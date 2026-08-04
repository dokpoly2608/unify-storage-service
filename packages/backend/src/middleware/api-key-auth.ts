import type { Middleware } from "koa";
import { HttpError } from "../http/errors.js";
import { hashApiKey, keyPrefixOf } from "../auth/keys.js";
import * as apiKeysDao from "../dao/api-keys.dao.js";

function extractKey(ctx: { headers: { [key: string]: string | string[] | undefined } }): string | null {
  const xKey = ctx.headers["x-api-key"];
  if (typeof xKey === "string" && xKey) return xKey;
  const auth = ctx.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return null;
}

/**
 * Require a valid programmatic API key (X-API-Key or Authorization: Bearer <key>).
 * Resolves the key by prefix index then sha256-compares; checks status/expiry and
 * records last_used_at. Sets ctx.state.apiKey (with projectId).
 */
export const apiKeyAuth: Middleware = async (ctx, next) => {
  const raw = extractKey(ctx);
  if (!raw) throw HttpError.unauthorized("missing api key");
  const candidates = await apiKeysDao.findByPrefix(keyPrefixOf(raw));
  const match = candidates.find((k) => k.key_hash === hashApiKey(raw));
  if (!match) throw HttpError.unauthorized("invalid api key");
  if (match.status !== "active") throw HttpError.unauthorized("api key revoked");
  if (match.expires_at && new Date(match.expires_at).getTime() < Date.now()) {
    throw HttpError.unauthorized("api key expired");
  }
  void apiKeysDao.touchLastUsed(match.id).catch(() => {});
  ctx.state.apiKey = {
    id: match.id,
    projectId: match.project_id,
    name: match.name,
    scopes: match.scopes,
  };
  await next();
};
