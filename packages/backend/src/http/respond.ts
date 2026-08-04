import type { Context } from "koa";

/** Success envelope: { code: 0, message: "ok", data }. */
export function ok<T>(ctx: Context, data: T, status = 200): void {
  ctx.status = status;
  ctx.body = { code: 0, message: "ok", data };
}
