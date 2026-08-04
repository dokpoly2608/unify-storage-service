# API Reference

Base URL: `http://8.153.163.82:8803` (deployed) / `http://localhost:3046` (local). All responses: `{ code, message, data }` (`code: 0` = success).

🔒 = admin JWT (`Authorization: Bearer <jwt>`) · 🔑 = consumer API key (`X-API-Key: <key>`)

## Auth

| Method & path | Auth | Body / params | Returns (`data`) |
|---|---|---|---|
| `POST /api/auth/login` | — | `{ username, password }` | `{ token, user: { id, username, role } }` — the JWT for admin routes |

## Consumer (API key)

| Method & path | Params | Returns (`data`) |
|---|---|---|
| 🔑 `GET /api/whoami` | — | `{ id, projectId, name, scopes }` — confirm the key + its project |
| 🔑 `POST /api/objects` | multipart: `file`*, `bucket`*, `key?` | `{ object, deduped, url }` (201). `url` = direct (public) or presigned (private) |
| 🔑 `GET /api/objects` | query: `bucketId?`, `prefix?`, `limit?`(≤200), `offset?` | `ObjectRow[]` |
| 🔑 `GET /api/objects/:id` | — | `{ object, bucket, url }` |
| 🔑 `GET /api/objects/:id/presign` | — | `{ id, url, expiresInSeconds: 3600 }` (fresh signed URL) |
| 🔑 `DELETE /api/objects/:id` | — | `{ id }` |

\* required. The key resolves to a project; all operations are scoped to it.

### Upload example

```bash
curl -X POST "$BASE/api/objects" -H "X-API-Key: $KEY" \
  -F "file=@img.png" -F "bucket=photos"            # optional: -F "key=custom/path.png"
```

## Admin (JWT) — projects

| Method & path | Body | Returns |
|---|---|---|
| 🔒 `GET /api/admin/projects` | — | `Project[]` |
| 🔒 `POST /api/admin/projects` | `{ name, slug?, description? }` | `Project` (201) |
| 🔒 `GET /api/admin/projects/:id` | — | `Project` |
| 🔒 `DELETE /api/admin/projects/:id` | — | `{ id }` (cascades its buckets/objects/keys) |

## Admin (JWT) — API keys (per project)

| Method & path | Body | Returns |
|---|---|---|
| 🔒 `GET /api/admin/projects/:projectId/api-keys` | — | `ApiKey[]` (no `key_hash`) |
| 🔒 `POST /api/admin/projects/:projectId/api-keys` | `{ name, scopes? }` | `{ apiKey, secret }` (201) — **`secret` shown once** |
| 🔒 `DELETE /api/admin/projects/:projectId/api-keys/:id` | — | `{ id, status: "revoked" }` |

## Admin (JWT) — buckets (per project)

| Method & path | Body | Returns |
|---|---|---|
| 🔒 `GET /api/admin/projects/:projectId/buckets` | — | `Bucket[]` |
| 🔒 `POST /api/admin/projects/:projectId/buckets` | `{ name, visibility, description? }` | `Bucket` (201) — creates the MinIO bucket + sets its policy |
| 🔒 `PATCH /api/admin/projects/:projectId/buckets/:id` | `{ visibility }` | `Bucket` — toggles public/private (updates the MinIO policy) |
| 🔒 `DELETE /api/admin/projects/:projectId/buckets/:id` | — | `{ id }` |

## Admin (JWT) — objects & audit (per project, read/delete)

| Method & path | Returns |
|---|---|
| 🔒 `GET /api/admin/projects/:projectId/objects` | `ObjectRow[]` (query: `bucketId?`,`prefix?`,`limit?`,`offset?`) |
| 🔒 `GET /api/admin/projects/:projectId/objects/:id` | `{ object, bucket, url }` |
| 🔒 `GET /api/admin/projects/:projectId/objects/:id/presign` | `{ id, url, expiresInSeconds }` |
| 🔒 `DELETE /api/admin/projects/:projectId/objects/:id` | `{ id }` |
| 🔒 `GET /api/admin/projects/:projectId/audit` | `AuditRow[]` (recent audit log) |

## Types

```ts
Project  { id, name, slug, description, status, created_at, updated_at }
Bucket   { id, project_id, name, visibility: "public"|"private", description, cdn_base_url, created_at, updated_at }
ApiKey   { id, project_id, name, key_prefix, scopes, status: "active"|"revoked", expires_at, last_used_at, created_at, updated_at }
ObjectRow { id, project_id, bucket_id, obj_key, original_name, content_type, size_bytes, sha256, visibility, created_at, deleted_at }
AuditRow { id, project_id, api_key_id, user_id, action, bucket, obj_key, ip, status, detail, created_at }
```

## Error codes

| HTTP | Meaning |
|---|---|
| 400 | validation error (zod) — `message` lists the field |
| 401 | missing/invalid API key or JWT (or revoked / expired key) |
| 404 | object/project/bucket not found (or not in the caller's project) |
| 409 | duplicate slug / object key already exists |
| 413 | upload exceeds 100 MB |
