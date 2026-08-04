import { db } from "../db/kysely.js";

export function list() {
  return db.selectFrom("projects").selectAll().orderBy("id", "desc").execute();
}

export function findById(id: number) {
  return db.selectFrom("projects").selectAll().where("id", "=", id).executeTakeFirst();
}

export function findBySlug(slug: string) {
  return db.selectFrom("projects").selectAll().where("slug", "=", slug).executeTakeFirst();
}

export async function create(data: {
  name: string;
  slug: string;
  description: string | null;
}) {
  const result = await db.insertInto("projects").values(data).executeTakeFirstOrThrow();
  const row = await findById(Number(result.insertId));
  if (!row) throw new Error("project insert returned no row");
  return row;
}

export async function remove(id: number) {
  const result = await db.deleteFrom("projects").where("id", "=", id).executeTakeFirst();
  return Number(result.numDeletedRows) > 0;
}
