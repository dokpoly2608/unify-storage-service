import Router from "@koa/router";
import { readFile, unlink } from "node:fs/promises";
import { ok } from "../http/respond.js";
import { HttpError } from "../http/errors.js";
import { parseIdParam, parseQuery } from "../http/validate.js";
import { listObjectsQuerySchema, presignQuerySchema } from "../validation.js";
import { apiKeyAuth } from "../middleware/api-key-auth.js";
import {
  deleteObject,
  getObject,
  listObjects,
  presignObject,
  uploadObject,
} from "../services/objects.service.js";

// koa-body puts multipart files / fields on ctx.request; access via cast (its type
// augmentation isn't reliably in scope across all files).
interface UploadedFile {
  filepath: string;
  originalFilename?: string;
  mimetype?: string;
  size?: number;
}

function fileOf(ctx: { request: unknown }): UploadedFile | undefined {
  const files = (
    ctx.request as {
      files?: Record<string, UploadedFile | UploadedFile[] | undefined>;
    }
  ).files;
  const f = files?.file;
  return Array.isArray(f) ? f[0] : f;
}

function fieldsOf(ctx: { request: unknown }): Record<string, unknown> {
  return ((ctx.request as { body?: unknown }).body ?? {}) as Record<string, unknown>;
}

export const objectsController = new Router();
objectsController.use(apiKeyAuth);

objectsController.get("/", async (ctx) => {
  const apiKey = ctx.state.apiKey;
  if (!apiKey) throw HttpError.unauthorized();
  const q = parseQuery(ctx, listObjectsQuerySchema);
  ok(ctx, await listObjects(apiKey.projectId, q));
});

objectsController.post("/", async (ctx) => {
  const apiKey = ctx.state.apiKey;
  if (!apiKey) throw HttpError.unauthorized();
  const file = fileOf(ctx);
  if (!file) throw HttpError.badRequest("missing 'file'");
  const fields = fieldsOf(ctx);
  const bucketName = typeof fields.bucket === "string" ? fields.bucket : undefined;
  if (!bucketName) throw HttpError.badRequest("bucket is required");
  const key = typeof fields.key === "string" ? fields.key : undefined;

  let data: Buffer;
  try {
    data = await readFile(file.filepath);
  } finally {
    await unlink(file.filepath).catch(() => {});
  }
  ok(
    ctx,
    await uploadObject({
      projectId: apiKey.projectId,
      bucketName,
      key,
      originalName: file.originalFilename,
      contentType: file.mimetype,
      data,
      actor: { apiKeyId: apiKey.id, ip: ctx.ip },
    }),
    201,
  );
});

objectsController.get("/:id", async (ctx) => {
  const apiKey = ctx.state.apiKey;
  if (!apiKey) throw HttpError.unauthorized();
  ok(ctx, await getObject(parseIdParam(ctx.params.id), apiKey.projectId));
});

objectsController.get("/:id/presign", async (ctx) => {
  const apiKey = ctx.state.apiKey;
  if (!apiKey) throw HttpError.unauthorized();
  const { disposition } = parseQuery(ctx, presignQuerySchema);
  ok(ctx, await presignObject(parseIdParam(ctx.params.id), apiKey.projectId, { disposition }));
});

objectsController.delete("/:id", async (ctx) => {
  const apiKey = ctx.state.apiKey;
  if (!apiKey) throw HttpError.unauthorized();
  ok(
    ctx,
    await deleteObject(parseIdParam(ctx.params.id), apiKey.projectId, {
      apiKeyId: apiKey.id,
      ip: ctx.ip,
    }),
  );
});
