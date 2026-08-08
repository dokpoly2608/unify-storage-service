import type { Context } from "koa";

/** Success envelope: { code: 0, message: "ok", data }. */
export function ok<T>(ctx: Context, data: T, status = 200): void {
  ctx.status = status;
  ctx.body = { code: 0, message: "ok", data };
}

/** Paginated list payload returned by list endpoints that support paging. */
export interface PageResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}
