import { db } from "../db/kysely.js";
import { nowMysql } from "../utils.js";

export function findByPrefix(prefix: string) {
  return db.selectFrom("api_keys").selectAll().where("key_prefix", "=", prefix).execute();
}

export function listByProject(projectId: number) {
  return db
    .selectFrom("api_keys")
    .selectAll()
    .where("project_id", "=", projectId)
    .orderBy("id", "desc")
    .execute();
}

export async function create(data: {
  project_id: number;
  name: string;
  key_prefix: string;
  key_hash: string;
  key_secret: string;
  scopes: unknown;
}) {
  const result = await db
    .insertInto("api_keys")
    .values({
      project_id: data.project_id,
      name: data.name,
      key_prefix: data.key_prefix,
      key_hash: data.key_hash,
      key_secret: data.key_secret,
      scopes: data.scopes != null ? JSON.stringify(data.scopes) : null,
    })
    .executeTakeFirstOrThrow();
  const row = await db
    .selectFrom("api_keys")
    .selectAll()
    .where("id", "=", Number(result.insertId))
    .executeTakeFirst();
  if (!row) throw new Error("api_key insert returned no row");
  return row;
}

export function touchLastUsed(id: number) {
  return db.updateTable("api_keys").set({ last_used_at: nowMysql() }).where("id", "=", id).execute();
}

export async function revoke(id: number, projectId: number) {
  const result = await db
    .updateTable("api_keys")
    .set({ status: "revoked" })
    .where("id", "=", id)
    .where("project_id", "=", projectId)
    .executeTakeFirst();
  return Number(result.numUpdatedRows) > 0;
}
