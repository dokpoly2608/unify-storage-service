import { db } from "../db/kysely.js";

export function listByProject(projectId: number, opts: { limit: number; offset: number }) {
  return db
    .selectFrom("audit_logs")
    .selectAll()
    .where("project_id", "=", projectId)
    .orderBy("id", "desc")
    .limit(opts.limit)
    .offset(opts.offset)
    .execute();
}

/** Total audit row count for a project (for pagination). */
export async function countByProject(projectId: number) {
  const r = await db
    .selectFrom("audit_logs")
    .where("project_id", "=", projectId)
    .select((eb) => eb.fn.count("id").as("c"))
    .executeTakeFirst();
  return Number(r?.c ?? 0);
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
