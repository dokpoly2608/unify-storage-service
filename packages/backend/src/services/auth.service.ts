import { HttpError } from "../http/errors.js";
import { verifyPassword } from "../auth/password.js";
import { signToken } from "../auth/jwt.js";
import { generateApiKey } from "../auth/keys.js";
import * as usersDao from "../dao/users.dao.js";
import * as apiKeysDao from "../dao/api-keys.dao.js";
import * as projectsDao from "../dao/projects.dao.js";

/** Admin login — verifies credentials, issues a JWT. */
export async function login(username: string, password: string) {
  const user = await usersDao.findByUsername(username);
  if (!user || user.status !== "active") throw HttpError.unauthorized("invalid credentials");
  const matched = await verifyPassword(password, user.password_hash);
  if (!matched) throw HttpError.unauthorized("invalid credentials");
  const token = signToken({ sub: user.id, username: user.username, role: user.role });
  return { token, user: { id: user.id, username: user.username, role: user.role } };
}

/** Create an API key for a project; returns the plaintext secret ONCE. */
export async function createApiKey(
  projectId: number,
  input: { name: string; scopes?: unknown },
) {
  const project = await projectsDao.findById(projectId);
  if (!project) throw HttpError.notFound("project not found");
  const { fullKey, prefix, hash } = generateApiKey();
  const row = await apiKeysDao.create({
    project_id: projectId,
    name: input.name,
    key_prefix: prefix,
    key_hash: hash,
    // Stored in plaintext so admins can re-copy it later. SECURITY TRADE-OFF: a DB
    // compromise exposes every key (key_hash alone would not). Accepted by design.
    key_secret: fullKey,
    scopes: input.scopes ?? null,
  });
  const { key_hash: _omit, ...safe } = row;
  return { apiKey: safe, secret: fullKey };
}

export async function listApiKeys(projectId: number) {
  const rows = await apiKeysDao.listByProject(projectId);
  return rows.map(({ key_hash: _omit, ...rest }) => rest);
}

export async function revokeApiKey(projectId: number, keyId: number) {
  const ok = await apiKeysDao.revoke(keyId, projectId);
  if (!ok) throw HttpError.notFound("api key not found");
  return { id: keyId, status: "revoked" };
}
