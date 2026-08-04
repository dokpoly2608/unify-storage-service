import type { ColumnType } from "kysely";
export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>
  ? ColumnType<S, I | undefined, U>
  : ColumnType<T, T | undefined, T>;
export type Timestamp = ColumnType<Date, Date | string, Date | string>;

export type api_keys = {
    id: Generated<number>;
    project_id: number;
    name: string;
    key_prefix: string;
    key_hash: string;
    scopes: unknown | null;
    status: Generated<string>;
    expires_at: Timestamp | null;
    last_used_at: Timestamp | null;
    created_at: Generated<Timestamp>;
    updated_at: Generated<Timestamp>;
};
export type audit_logs = {
    id: Generated<number>;
    project_id: number | null;
    api_key_id: number | null;
    user_id: number | null;
    action: string;
    bucket: string | null;
    obj_key: string | null;
    ip: string | null;
    status: Generated<string>;
    detail: unknown | null;
    created_at: Generated<Timestamp>;
};
export type buckets = {
    id: Generated<number>;
    project_id: number | null;
    name: string;
    visibility: Generated<string>;
    description: string | null;
    cdn_base_url: string | null;
    created_at: Generated<Timestamp>;
    updated_at: Generated<Timestamp>;
};
export type ip_whitelist_rules = {
    id: Generated<number>;
    project_id: number | null;
    cidr: string;
    action: Generated<string>;
    note: string | null;
    created_at: Generated<Timestamp>;
};
export type objects = {
    id: Generated<number>;
    project_id: number;
    bucket_id: number;
    obj_key: string;
    original_name: string | null;
    content_type: string | null;
    size_bytes: Generated<number>;
    sha256: string | null;
    width: number | null;
    height: number | null;
    metadata: unknown | null;
    visibility: Generated<string>;
    created_at: Generated<Timestamp>;
    deleted_at: Timestamp | null;
};
export type projects = {
    id: Generated<number>;
    name: string;
    slug: string;
    description: string | null;
    status: Generated<string>;
    created_at: Generated<Timestamp>;
    updated_at: Generated<Timestamp>;
};
export type settings = {
    k: string;
    v: string | null;
    updated_at: Generated<Timestamp>;
};
export type users = {
    id: Generated<number>;
    username: string;
    password_hash: string;
    role: Generated<string>;
    status: Generated<string>;
    created_at: Generated<Timestamp>;
    updated_at: Generated<Timestamp>;
};
export type DB = {
    api_keys: api_keys;
    audit_logs: audit_logs;
    buckets: buckets;
    ip_whitelist_rules: ip_whitelist_rules;
    objects: objects;
    projects: projects;
    settings: settings;
    users: users;
};
