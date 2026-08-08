/**
 * Apply src/db/schema.mysql.sql to the configured MySQL database.
 * Run: `pnpm --filter @uss/backend db:apply` (env: MYSQL_*).
 * Idempotent — uses CREATE TABLE IF NOT EXISTS.
 */
import mysql from "mysql2/promise";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const required = ["MYSQL_HOST", "MYSQL_PORT", "MYSQL_USER", "MYSQL_PASSWORD", "MYSQL_DATABASE"] as const;
for (const name of required) {
  if (!process.env[name]) throw new Error(`[apply-schema] missing env ${name}`);
}

const sqlPath = path.resolve(__dirname, "../src/db/schema.mysql.sql");
const sql = fs.readFileSync(sqlPath, "utf8");

/** Add a column to an existing table if it isn't there yet. */
async function addColumnIfMissing(
  conn: mysql.Connection,
  table: string,
  column: string,
  defn: string,
) {
  const [rows] = await conn.query<{ COLUMN_NAME: string }[]>(
    "SELECT COLUMN_NAME FROM information_schema.columns WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?",
    [process.env.MYSQL_DATABASE, table, column],
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${defn}`);
    console.log(`[apply-schema] added column ${table}.${column}`);
  }
}

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  multipleStatements: true,
});

try {
  await conn.query("SET time_zone = '+00:00'");
  await conn.query(sql);

  // Additive migrations: CREATE TABLE IF NOT EXISTS won't alter an already-existing
  // table, so columns added after launch are applied here (idempotent, version-safe).
  await addColumnIfMissing(conn, "api_keys", "key_secret", "VARCHAR(128) NULL");

  const [rows] = await conn.query<{ TABLE_NAME: string }[]>(
    "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME",
    [process.env.MYSQL_DATABASE],
  );
  console.log("[apply-schema] OK. tables:", rows.map((r) => r.TABLE_NAME).join(", "));
} finally {
  await conn.end();
}
