import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { HttpError } from "../http/errors.js";
import { parseIdParam, parseQuery } from "../http/validate.js";
import { listObjectsQuerySchema, presignQuerySchema } from "../validation.js";
import {
  deleteObject,
  getObject,
  listObjectsPage,
  objectContent,
  presignObject,
} from "../services/objects.service.js";

/** Admin views/management of objects within a project (for the console). */
export const adminObjectsController = new Router();

adminObjectsController.get("/", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(ctx, await listObjectsPage(projectId, parseQuery(ctx, listObjectsQuerySchema)));
});

adminObjectsController.get("/:id", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(ctx, await getObject(parseIdParam(ctx.params.id), projectId));
});

/** Capped UTF-8 text body for the in-console preview modal. */
adminObjectsController.get("/:id/content", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(ctx, await objectContent(parseIdParam(ctx.params.id), projectId));
});

adminObjectsController.get("/:id/presign", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  const { disposition } = parseQuery(ctx, presignQuerySchema);
  ok(ctx, await presignObject(parseIdParam(ctx.params.id), projectId, { disposition }));
});

adminObjectsController.delete("/:id", async (ctx) => {
  if (!ctx.state.user) throw HttpError.unauthorized();
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(
    ctx,
    await deleteObject(parseIdParam(ctx.params.id), projectId, {
      userId: ctx.state.user.id,
      ip: ctx.ip,
    }),
  );
});
