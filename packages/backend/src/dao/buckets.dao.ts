import { db } from "../db/kysely.js";

export function findById(id: number) {
  return db.selectFrom("buckets").selectAll().where("id", "=", id).executeTakeFirst();
}

export function findByName(name: string) {
  return db.selectFrom("buckets").selectAll().where("name", "=", name).executeTakeFirst();
}

export function listByProject(projectId: number) {
  return db
    .selectFrom("buckets")
    .selectAll()
    .where("project_id", "=", projectId)
    .orderBy("id", "desc")
    .execute();
}

export async function create(data: {
  project_id: number;
  name: string;
  visibility: string;
  description: string | null;
}) {
  const result = await db.insertInto("buckets").values(data).executeTakeFirstOrThrow();
  const row = await findById(Number(result.insertId));
  if (!row) throw new Error("bucket insert returned no row");
  return row;
}

export function updateVisibility(id: number, visibility: string) {
  return db.updateTable("buckets").set({ visibility }).where("id", "=", id).executeTakeFirst();
}

export function remove(id: number) {
  return db.deleteFrom("buckets").where("id", "=", id).executeTakeFirst();
}
