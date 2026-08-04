import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { HttpError } from "../http/errors.js";
import { parseBody, parseIdParam } from "../http/validate.js";
import { createBucketSchema, updateBucketSchema } from "../validation.js";
import {
  createBucket,
  deleteBucket,
  listBuckets,
  updateBucketVisibility,
} from "../services/buckets.service.js";

export const bucketsController = new Router();

bucketsController.get("/", async (ctx) => {
  ok(ctx, await listBuckets(parseIdParam(ctx.params.projectId, "projectId")));
});

bucketsController.post("/", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  if (!ctx.state.user) throw HttpError.unauthorized();
  const input = parseBody(ctx, createBucketSchema);
  ok(
    ctx,
    await createBucket(projectId, input, { userId: ctx.state.user.id, ip: ctx.ip }),
    201,
  );
});

bucketsController.patch("/:id", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  if (!ctx.state.user) throw HttpError.unauthorized();
  const input = parseBody(ctx, updateBucketSchema);
  ok(
    ctx,
    await updateBucketVisibility(projectId, parseIdParam(ctx.params.id), input.visibility, {
      userId: ctx.state.user.id,
      ip: ctx.ip,
    }),
  );
});

bucketsController.delete("/:id", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  if (!ctx.state.user) throw HttpError.unauthorized();
  ok(
    ctx,
    await deleteBucket(projectId, parseIdParam(ctx.params.id), {
      userId: ctx.state.user.id,
      ip: ctx.ip,
    }),
  );
});
