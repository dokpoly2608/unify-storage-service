import type { Context } from "koa";
import { z } from "zod";
import { HttpError } from "./errors.js";

function issueMessage(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join(".") || "value"}: ${i.message}`).join("; ");
}

/** Validate ctx.request.body against a zod schema; throws 400 on failure. */
export function parseBody<S extends z.ZodTypeAny>(ctx: Context, schema: S): z.infer<S> {
  const body = (ctx.request as unknown as { body?: unknown }).body;
  const result = schema.safeParse(body);
  if (!result.success) throw HttpError.badRequest(issueMessage(result.error));
  return result.data;
}

/** Validate ctx.request.query against a zod schema; throws 400 on failure. */
export function parseQuery<S extends z.ZodTypeAny>(ctx: Context, schema: S): z.infer<S> {
  const result = schema.safeParse(ctx.request.query);
  if (!result.success) throw HttpError.badRequest(issueMessage(result.error));
  return result.data;
}

/** Parse a positive integer path param; throws 400 on failure. */
export function parseIdParam(value: string | undefined, name = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw HttpError.badRequest(`invalid ${name}`);
  return n;
}
