import type { Middleware } from "koa";
import { logger } from "../logger.js";

export const requestLogger: Middleware = async (ctx, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  logger.info({ method: ctx.method, url: ctx.url, status: ctx.status, ms }, "request");
};
