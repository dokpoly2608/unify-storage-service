import Router from "@koa/router";
import { ok } from "../http/respond.js";

export const healthController = new Router();

healthController.get("/", (ctx) => {
  ok(ctx, { status: "ok", time: new Date().toISOString() });
});
