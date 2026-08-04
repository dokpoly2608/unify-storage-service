/**
 * Standalone Kysely instance — shares the mysql2 pool with everything else.
 *
 * NormalizeAtPlugin runs normalizeRows() over every result so `*_at` DATETIME columns
 * come back as explicit UTC ISO strings (matching the hand-written Database type, which
 * types these columns as `string`). This is the primary query path for the DAO layer.
 */
import { Kysely, MysqlDialect } from "kysely";
import type {
  KyselyPlugin,
  PluginTransformQueryArgs,
  PluginTransformResultArgs,
  QueryResult,
  UnknownRow,
} from "kysely";
import type { Database } from "./types.js";
import { getPool, normalizeRows } from "./pool.js";

class NormalizeAtPlugin implements KyselyPlugin {
  transformQuery({ node }: PluginTransformQueryArgs) {
    return node;
  }
  async transformResult({ result }: PluginTransformResultArgs): Promise<QueryResult<UnknownRow>> {
    return { ...result, rows: normalizeRows(result.rows) };
  }
}

export const db = new Kysely<Database>({
  dialect: new MysqlDialect({ pool: getPool() }),
  plugins: [new NormalizeAtPlugin()],
});
