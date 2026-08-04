/**
 * MySQL connection pool + datetime normalization utilities.
 *
 * Connection params come ONLY from MYSQL_* env vars (no defaults); a missing required
 * var fails fast at module load so we never silently connect to the wrong database.
 *
 * The pool is the mysql2 *callback* variant — Kysely's MysqlDriver needs the callback
 * API (see kysely node_modules driver). Both the Kysely `db` and (indirectly) any raw
 * helpers share this one pool.
 */
import mysql from "mysql2";
import type { Pool as CallbackPool } from "mysql2";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`[db] missing required env ${name} (configure MYSQL_* — see .env.example)`);
  }
  return value;
}

const globalForPool = globalThis as unknown as { __mysqlPool?: CallbackPool };

export function getPool(): CallbackPool {
  if (!globalForPool.__mysqlPool) {
    globalForPool.__mysqlPool = mysql.createPool({
      host: requireEnv("MYSQL_HOST"),
      port: Number(requireEnv("MYSQL_PORT")),
      user: requireEnv("MYSQL_USER"),
      password: requireEnv("MYSQL_PASSWORD"),
      database: requireEnv("MYSQL_DATABASE"),
      charset: "utf8mb4",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      dateStrings: ["DATETIME"],
    });
  }
  return globalForPool.__mysqlPool;
}

/**
 * Convert a "YYYY-MM-DD HH:MM:SS" DATETIME string (session tz is +00:00) into an
 * explicit UTC ISO string. Non-matching values pass through unchanged.
 */
export function mysqlDatetimeToUtcIso(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const m = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(\.\d{1,3})?$/);
  if (!m) return value;
  const ms = (m[3] ?? ".0").slice(1).padEnd(3, "0");
  return `${m[1]}T${m[2]}.${ms}Z`;
}

/** Normalize all `*_at` DATETIME columns of a row to explicit UTC ISO strings. */
export function normalizeAtColumns<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const [k, v] of Object.entries(out)) {
    if (k.endsWith("_at")) out[k] = mysqlDatetimeToUtcIso(v);
  }
  return out as T;
}

export function normalizeRows<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.map(normalizeAtColumns);
}
