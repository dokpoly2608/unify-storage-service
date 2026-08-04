/**
 * Connection smoke test: verify both engines (Kysely `db` + Prisma `pdb`) reach the DB.
 * Run: `pnpm --filter @uss/backend db:check` (env: MYSQL_*; requires db:generate first).
 *
 * Both clients keep the event loop alive (pools/adapter), so we explicitly disconnect
 * both and force process.exit — otherwise the process hangs after the checks pass.
 */
import { db } from "../src/db/kysely.js";
import { pdb } from "../src/db/prisma.js";

async function main() {
  console.log("[db-check] querying via kysely ...");
  const viaKysely = await db.selectFrom("projects").selectAll().limit(1).execute();
  console.log("[db-check] kysely OK, sample projects rows =", viaKysely.length);

  console.log("[db-check] querying via prisma ...");
  const viaPrisma = await pdb.projects.count();
  console.log("[db-check] prisma OK, projects count =", viaPrisma);

  console.log("[db-check] introspecting via kysely ...");
  const tables = await db.introspection.getTables();
  console.log("[db-check] tables:", tables.map((t) => t.name).join(", "));

  console.log("[db-check] ALL OK — both engines connected.");
}

let exitCode = 0;
try {
  await main();
} catch (e) {
  console.error("[db-check] FAILED:", e);
  exitCode = 1;
} finally {
  await db.destroy().catch(() => {});
  await pdb.$disconnect().catch(() => {});
}
process.exit(exitCode);
