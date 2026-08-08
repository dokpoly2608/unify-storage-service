import type { PageResult } from "../http/respond.js";
import * as auditDao from "../dao/audit-logs.dao.js";

type AuditRow = Awaited<ReturnType<typeof auditDao.listByProject>>[number];

export async function listAudit(
  projectId: number,
  opts: { limit?: number; offset?: number } = {},
): Promise<PageResult<AuditRow>> {
  const limit = opts.limit ?? 50;
  const offset = opts.offset ?? 0;
  const [items, total] = await Promise.all([
    auditDao.listByProject(projectId, { limit, offset }),
    auditDao.countByProject(projectId),
  ]);
  return { items, total, limit, offset };
}

export interface Actor {
  apiKeyId?: number;
  userId?: number;
  ip?: string;
}

export interface AuditEntry {
  projectId: number | null;
  actor?: Actor;
  action: string;
  bucket?: string | null;
  objKey?: string | null;
  status?: string;
  detail?: unknown;
}

/** Fire-and-forget-style audit write (errors are swallowed, never break the request). */
export function logAudit(entry: AuditEntry): Promise<number> {
  return auditDao.create({
    project_id: entry.projectId,
    api_key_id: entry.actor?.apiKeyId ?? null,
    user_id: entry.actor?.userId ?? null,
    action: entry.action,
    bucket: entry.bucket ?? null,
    obj_key: entry.objKey ?? null,
    ip: entry.actor?.ip ?? null,
    status: entry.status ?? "ok",
    detail: entry.detail ?? null,
  });
}
