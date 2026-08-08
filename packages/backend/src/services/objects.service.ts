import { createHash, randomUUID } from "node:crypto";
import { HttpError } from "../http/errors.js";
import type { PageResult } from "../http/respond.js";
import { storage } from "../storage.js";
import * as bucketsDao from "../dao/buckets.dao.js";
import * as objectsDao from "../dao/objects.dao.js";
import { logAudit, type Actor } from "./audit.js";

type ObjectRow = NonNullable<Awaited<ReturnType<typeof objectsDao.findById>>>;
type BucketRow = NonNullable<Awaited<ReturnType<typeof bucketsDao.findById>>>;

export interface UploadInput {
  projectId: number;
  bucketName: string;
  key?: string;
  originalName?: string;
  contentType?: string;
  data: Buffer;
  actor?: Actor;
}

async function accessUrl(obj: ObjectRow, bucket: BucketRow): Promise<string> {
  if (bucket.visibility === "public") return storage.publicUrl(bucket.name, obj.obj_key);
  return storage.presignedGetObject(bucket.name, obj.obj_key, 3600);
}

function defaultKey(originalName?: string): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(
    d.getUTCDate(),
  ).padStart(2, "0")}`;
  const ext =
    originalName && originalName.includes(".")
      ? originalName.slice(originalName.lastIndexOf("."))
      : "";
  return `${ymd}/${randomUUID()}${ext}`;
}

export async function uploadObject(input: UploadInput) {
  const bucket = await bucketsDao.findByName(input.bucketName);
  if (!bucket || bucket.project_id !== input.projectId)
    throw HttpError.notFound("bucket not found");

  const sha256 = createHash("sha256").update(input.data).digest("hex");
  const dup = await objectsDao.findByBucketAndSha(bucket.id, sha256);
  if (dup) {
    return { object: dup, deduped: true, url: await accessUrl(dup, bucket) };
  }

  const key = input.key ?? defaultKey(input.originalName);
  const conflict = await objectsDao.findByBucketAndKey(bucket.id, key);
  if (conflict) throw HttpError.conflict("object key already exists");

  const contentType = input.contentType ?? "application/octet-stream";
  await storage.putObject({ bucket: bucket.name, key, body: input.data, contentType });
  const row = await objectsDao.create({
    project_id: input.projectId,
    bucket_id: bucket.id,
    obj_key: key,
    original_name: input.originalName ?? null,
    content_type: contentType,
    size_bytes: input.data.length,
    sha256,
    metadata: null,
  });
  await logAudit({
    projectId: input.projectId,
    actor: input.actor,
    action: "object.upload",
    bucket: bucket.name,
    objKey: key,
    detail: { size: input.data.length, sha256 },
  });
  return { object: row, deduped: false, url: await accessUrl(row, bucket) };
}

export async function getObject(id: number, projectId: number) {
  const obj = await objectsDao.findById(id);
  if (!obj || obj.project_id !== projectId || obj.deleted_at)
    throw HttpError.notFound("object not found");
  const bucket = await bucketsDao.findById(obj.bucket_id);
  if (!bucket) throw HttpError.notFound("bucket not found");
  return { object: obj, bucket, url: await accessUrl(obj, bucket) };
}

export async function listObjects(
  projectId: number,
  opts: { bucketId?: number; prefix?: string; limit?: number; offset?: number },
) {
  return objectsDao.list({
    projectId,
    bucketId: opts.bucketId,
    prefix: opts.prefix,
    limit: opts.limit ?? 50,
    offset: opts.offset ?? 0,
  });
}

/**
 * Paged listing for the admin console — returns { items, total, limit, offset }.
 * (The consumer `GET /api/objects` still uses the bare-array `listObjects` above
 * to preserve its public contract.)
 */
export async function listObjectsPage(
  projectId: number,
  opts: { bucketId?: number; prefix?: string; limit?: number; offset?: number },
): Promise<PageResult<ObjectRow>> {
  const limit = opts.limit ?? 50;
  const offset = opts.offset ?? 0;
  const [items, total] = await Promise.all([
    objectsDao.list({ projectId, bucketId: opts.bucketId, prefix: opts.prefix, limit, offset }),
    objectsDao.count({ projectId, bucketId: opts.bucketId, prefix: opts.prefix }),
  ]);
  return { items, total, limit, offset };
}

export async function deleteObject(id: number, projectId: number, actor?: Actor) {
  const obj = await objectsDao.findById(id);
  if (!obj || obj.project_id !== projectId || obj.deleted_at)
    throw HttpError.notFound("object not found");
  const bucket = await bucketsDao.findById(obj.bucket_id);
  if (bucket) await storage.removeObject(bucket.name, obj.obj_key).catch(() => {});
  await objectsDao.remove(id);
  await logAudit({
    projectId,
    actor,
    action: "object.delete",
    bucket: bucket?.name ?? null,
    objKey: obj.obj_key,
  });
  return { id };
}

/** A safe, quoted filename for Content-Disposition (prefers original_name, falls
 *  back to the last path segment of the key). */
function downloadName(obj: ObjectRow): string {
  const base = obj.original_name?.trim() || obj.obj_key.split("/").pop() || obj.obj_key;
  return base.replace(/["\\/]/g, "_");
}

export async function presignObject(
  id: number,
  projectId: number,
  opts: { disposition?: "inline" | "attachment"; expiresInSeconds?: number } = {},
) {
  const obj = await objectsDao.findById(id);
  if (!obj || obj.project_id !== projectId || obj.deleted_at)
    throw HttpError.notFound("object not found");
  const bucket = await bucketsDao.findById(obj.bucket_id);
  if (!bucket) throw HttpError.notFound("bucket not found");
  const expiresInSeconds = opts.expiresInSeconds ?? 3600;

  if (opts.disposition) {
    // Force a Content-Disposition (inline = view, attachment = download). We must
    // presign even for public buckets — publicUrl is unsigned and can't carry
    // response-header overrides.
    const url = await storage.presignedGetObject(bucket.name, obj.obj_key, expiresInSeconds, {
      "response-content-disposition": `${opts.disposition}; filename="${downloadName(obj)}"`,
    });
    return { id, url, expiresInSeconds };
  }
  return { id, url: await accessUrl(obj, bucket), expiresInSeconds };
}

/** Cap on how many bytes the text-preview proxy reads (keeps huge files bounded). */
const PREVIEW_TEXT_CAP = 512 * 1024;

/**
 * Returns the (capped) UTF-8 text body of an object for in-console preview.
 * Reads only the first PREVIEW_TEXT_CAP bytes via a ranged GET so multi-MB files
 * don't get fully buffered. `truncated` tells the UI the text was cut off.
 */
export async function objectContent(id: number, projectId: number) {
  const obj = await objectsDao.findById(id);
  if (!obj || obj.project_id !== projectId || obj.deleted_at)
    throw HttpError.notFound("object not found");
  const bucket = await bucketsDao.findById(obj.bucket_id);
  if (!bucket) throw HttpError.notFound("bucket not found");

  const buf = await storage.getPartialObject(bucket.name, obj.obj_key, 0, PREVIEW_TEXT_CAP);
  return {
    contentType: obj.content_type,
    size: obj.size_bytes,
    truncated: obj.size_bytes > buf.length,
    content: buf.toString("utf8"),
  };
}
