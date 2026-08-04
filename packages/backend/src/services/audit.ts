import * as auditDao from "../dao/audit-logs.dao.js";

export function listAudit(projectId: number, limit = 50) {
  return auditDao.listByProject(projectId, limit);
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
