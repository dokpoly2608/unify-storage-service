import type { Middleware } from "koa";
import { HttpError } from "../http/errors.js";
import { logger } from "../logger.js";

/** Single error exit — converts thrown errors into { code, message, data: null }. */
export const errorHandler: Middleware = async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    ctx.status = status;
    ctx.body = {
      code: status,
      message: err instanceof Error ? err.message : "Internal Server Error",
      data: null,
      ...(process.env.NODE_ENV !== "production" &&
        status >= 500 &&
        err instanceof Error && { stack: err.stack }),
    };
    if (status >= 500 && err instanceof Error) {
      logger.error({ err: err.message, stack: err.stack }, "unhandled error");
    }
  }
};
