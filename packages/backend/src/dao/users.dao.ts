import { db } from "../db/kysely.js";

export function findByUsername(username: string) {
  return db.selectFrom("users").selectAll().where("username", "=", username).executeTakeFirst();
}

export async function create(data: {
  username: string;
  passwordHash: string;
  role: string;
}) {
  const result = await db
    .insertInto("users")
    .values({ username: data.username, password_hash: data.passwordHash, role: data.role })
    .executeTakeFirstOrThrow();
  const row = await db
    .selectFrom("users")
    .selectAll()
    .where("id", "=", Number(result.insertId))
    .executeTakeFirst();
  if (!row) throw new Error("user insert returned no row");
  return row;
}
