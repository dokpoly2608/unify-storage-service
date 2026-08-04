import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { parseIdParam } from "../http/validate.js";
import { listAudit } from "../services/audit.js";

export const auditController = new Router();

auditController.get("/", async (ctx) => {
  ok(ctx, await listAudit(parseIdParam(ctx.params.projectId, "projectId")));
});
