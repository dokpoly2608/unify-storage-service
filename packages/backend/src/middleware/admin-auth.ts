import type { Middleware } from "koa";
import { HttpError } from "../http/errors.js";
import { verifyToken } from "../auth/jwt.js";

/** Require a valid admin JWT (Authorization: Bearer <token>). Sets ctx.state.user. */
export const adminAuth: Middleware = async (ctx, next) => {
  const header = ctx.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw HttpError.unauthorized("missing bearer token");
  try {
    const payload = verifyToken(token);
    ctx.state.user = { id: payload.sub, username: payload.username, role: payload.role };
  } catch {
    throw HttpError.unauthorized("invalid or expired token");
  }
  await next();
};
