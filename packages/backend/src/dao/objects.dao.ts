import { db } from "../db/kysely.js";

export function findById(id: number) {
  return db.selectFrom("objects").selectAll().where("id", "=", id).executeTakeFirst();
}

export function findByBucketAndKey(bucketId: number, key: string) {
  return db
    .selectFrom("objects")
    .selectAll()
    .where("bucket_id", "=", bucketId)
    .where("obj_key", "=", key)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
}

export function findByBucketAndSha(bucketId: number, sha256: string) {
  return db
    .selectFrom("objects")
    .selectAll()
    .where("bucket_id", "=", bucketId)
    .where("sha256", "=", sha256)
    .where("deleted_at", "is", null)
    .executeTakeFirst();
}

export interface ListObjectsOpts {
  projectId: number;
  bucketId?: number;
  prefix?: string;
  limit: number;
  offset: number;
}

export function list(opts: ListObjectsOpts) {
  let q = db
    .selectFrom("objects")
    .selectAll()
    .where("project_id", "=", opts.projectId)
    .where("deleted_at", "is", null);
  if (opts.bucketId) q = q.where("bucket_id", "=", opts.bucketId);
  if (opts.prefix) q = q.where("obj_key", "like", `${opts.prefix}%`);
  return q.orderBy("id", "desc").limit(opts.limit).offset(opts.offset).execute();
}

/** Total row count for the same filter set used by `list()` (for pagination). */
export async function count(opts: {
  projectId: number;
  bucketId?: number;
  prefix?: string;
}) {
  let q = db
    .selectFrom("objects")
    .where("project_id", "=", opts.projectId)
    .where("deleted_at", "is", null)
    .select((eb) => eb.fn.count("id").as("c"));
  if (opts.bucketId) q = q.where("bucket_id", "=", opts.bucketId);
  if (opts.prefix) q = q.where("obj_key", "like", `${opts.prefix}%`);
  const r = await q.executeTakeFirst();
  // mysql may surface COUNT as bigint/string; coerce to a safe number.
  return Number(r?.c ?? 0);
}

export async function create(data: {
  project_id: number;
  bucket_id: number;
  obj_key: string;
  original_name: string | null;
  content_type: string | null;
  size_bytes: number;
  sha256: string | null;
  metadata: unknown;
}) {
  const result = await db
    .insertInto("objects")
    .values({
      ...data,
      metadata: data.metadata != null ? JSON.stringify(data.metadata) : null,
    })
    .executeTakeFirstOrThrow();
  const row = await findById(Number(result.insertId));
  if (!row) throw new Error("object insert returned no row");
  return row;
}

export function remove(id: number) {
  return db.deleteFrom("objects").where("id", "=", id).executeTakeFirst();
}
