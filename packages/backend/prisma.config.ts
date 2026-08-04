// Prisma CLI config (Prisma 7: the datasource URL is no longer allowed in schema.prisma).
// Used only by the CLI (db pull / generate). Runtime connection is the adapter in
// src/db/prisma.ts. URL is built from MYSQL_* env — no literals, no secrets committed.
import { defineConfig } from "prisma/config";

const url =
  process.env.DATABASE_URL ??
  `mysql://${process.env.MYSQL_USER}:${encodeURIComponent(
    process.env.MYSQL_PASSWORD ?? "",
  )}@${process.env.MYSQL_HOST}:${process.env.MYSQL_PORT}/${process.env.MYSQL_DATABASE}`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url },
});
