/**
 * Prisma + Kysely hybrid client (the "混合双打" architecture from dfp_rule_workbench).
 *
 * - Prisma Client (pdb): relational reads/writes (nested some/every, findMany, upsert)
 * - $kysely: complex/low-level queries (GROUP BY, FOR UPDATE, REGEXP, bulk cascade),
 *   sharing the underlying connection + transactions via prisma-extension-kysely.
 *
 * Prisma 7 requires a driver adapter (@prisma/adapter-mariadb speaks the MySQL protocol).
 * Credentials come from the same MYSQL_* env as the standalone Kysely `db`.
 *
 * Note: schema uses signed INT (no UNSIGNED), so $kysely reads return plain numbers
 * (no BigInt serialization issues). DATETIME via Prisma returns Date objects; convert
 * to ISO in the service layer when shaping responses.
 */
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { Kysely, MysqlAdapter, MysqlIntrospector, MysqlQueryCompiler } from "kysely";
import kyselyExtension from "prisma-extension-kysely";
import { PrismaClient } from "./generated/prisma/client.js";
import type { DB } from "./generated/kysely-types.js";
import { requireEnv } from "./pool.js";

const adapter = new PrismaMariaDb({
  host: requireEnv("MYSQL_HOST"),
  port: Number(requireEnv("MYSQL_PORT")),
  user: requireEnv("MYSQL_USER"),
  password: requireEnv("MYSQL_PASSWORD"),
  database: requireEnv("MYSQL_DATABASE"),
  connectionLimit: 10,
});

export const pdb = new PrismaClient({ adapter }).$extends(
  kyselyExtension({
    kysely: (driver) =>
      new Kysely<DB>({
        dialect: {
          createDriver: () => driver,
          createAdapter: () => new MysqlAdapter(),
          createIntrospector: (d) => new MysqlIntrospector(d),
          createQueryCompiler: () => new MysqlQueryCompiler(),
        },
      }),
  }),
);

export type { DB };
