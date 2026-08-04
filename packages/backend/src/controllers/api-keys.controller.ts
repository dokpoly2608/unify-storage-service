import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { parseBody, parseIdParam } from "../http/validate.js";
import { createApiKeySchema } from "../validation.js";
import { createApiKey, listApiKeys, revokeApiKey } from "../services/auth.service.js";

export const apiKeysController = new Router();

apiKeysController.get("/", async (ctx) => {
  ok(ctx, await listApiKeys(parseIdParam(ctx.params.projectId, "projectId")));
});

apiKeysController.post("/", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(ctx, await createApiKey(projectId, parseBody(ctx, createApiKeySchema)), 201);
});

apiKeysController.delete("/:id", async (ctx) => {
  const projectId = parseIdParam(ctx.params.projectId, "projectId");
  ok(ctx, await revokeApiKey(projectId, parseIdParam(ctx.params.id)));
});
