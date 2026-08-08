import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { parseIdParam, parseQuery } from "../http/validate.js";
import { listAuditQuerySchema } from "../validation.js";
import { listAudit } from "../services/audit.js";

export const auditController = new Router();

auditController.get("/", async (ctx) => {
  ok(
    ctx,
    await listAudit(parseIdParam(ctx.params.projectId, "projectId"), parseQuery(ctx, listAuditQuerySchema)),
  );
});
