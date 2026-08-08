/**
 * Kysely Database type — hand-mapped from src/db/schema.mysql.sql.
 *
 * Mapping conventions (aligned with pool.ts runtime behavior):
 *   - DATETIME → string  (pool has dateStrings:['DATETIME']; NormalizeAtPlugin turns
 *     `*_at` columns into explicit UTC ISO)
 *   - INT → number (signed; we deliberately avoid UNSIGNED to dodge BigInt friction)
 *   - VARCHAR status/type/visibility → string
 *   - JSON → unknown (mysql2 may return string or parsed object; caller asserts)
 *   - auto-increment / defaulted columns → Generated<>
 *   - nullable columns → T | null
 */
import type { Generated } from "kysely";

export interface Database {
  users: {
    id: Generated<number>;
    username: string;
    password_hash: string;
    role: Generated<string>;
    status: Generated<string>;
    created_at: Generated<string>;
    updated_at: Generated<string>;
  };

  projects: {
    id: Generated<number>;
    name: string;
    slug: string;
    description: string | null;
    status: Generated<string>;
    created_at: Generated<string>;
    updated_at: Generated<string>;
  };

  api_keys: {
    id: Generated<number>;
    project_id: number;
    name: string;
    key_prefix: string;
    key_hash: string;
    key_secret: string | null;
    scopes: unknown;
    status: Generated<string>;
    expires_at: string | null;
    last_used_at: string | null;
    created_at: Generated<string>;
    updated_at: Generated<string>;
  };

  buckets: {
    id: Generated<number>;
    project_id: number | null;
    name: string;
    visibility: Generated<string>;
    description: string | null;
    cdn_base_url: string | null;
    created_at: Generated<string>;
    updated_at: Generated<string>;
  };

  objects: {
    id: Generated<number>;
    project_id: number;
    bucket_id: number;
    obj_key: string;
    original_name: string | null;
    content_type: string | null;
    size_bytes: number;
    sha256: string | null;
    width: number | null;
    height: number | null;
    metadata: unknown;
    visibility: Generated<string>;
    created_at: Generated<string>;
    deleted_at: string | null;
  };

  audit_logs: {
    id: Generated<number>;
    project_id: number | null;
    api_key_id: number | null;
    user_id: number | null;
    action: string;
    bucket: string | null;
    obj_key: string | null;
    ip: string | null;
    status: Generated<string>;
    detail: unknown;
    created_at: Generated<string>;
  };

  ip_whitelist_rules: {
    id: Generated<number>;
    project_id: number | null;
    cidr: string;
    action: Generated<string>;
    note: string | null;
    created_at: Generated<string>;
  };

  settings: {
    k: string;
    v: string | null;
    updated_at: Generated<string>;
  };
}
