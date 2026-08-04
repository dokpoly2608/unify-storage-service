import { db } from "../db/kysely.js";

export function listByProject(projectId: number, limit = 50) {
  return db
    .selectFrom("audit_logs")
    .selectAll()
    .where("project_id", "=", projectId)
    .orderBy("id", "desc")
    .limit(limit)
    .execute();
}

export async function create(data: {
  project_id: number | null;
  api_key_id: number | null;
  user_id: number | null;
  action: string;
  bucket: string | null;
  obj_key: string | null;
  ip: string | null;
  status: string;
  detail: unknown;
}) {
  const result = await db
    .insertInto("audit_logs")
    .values({
      ...data,
      detail: data.detail != null ? JSON.stringify(data.detail) : null,
    })
    .executeTakeFirstOrThrow();
  return Number(result.insertId);
}
