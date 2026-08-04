# Developer Guide

How an application consumes the **Unify Storage Service** — upload/download/list/delete objects, and manage projects/buckets/API keys. (For deploying/operating the service itself, see the root [`README.md`](../../README.md) and [`docs/dokploy-autodeploy/`](../dokploy-autodeploy/).)

- **Base URL (deployed):** `http://8.153.163.82:8803`
- **Base URL (local dev):** `http://localhost:3046`
- **All responses** use the envelope `{ "code": 0, "message": "ok", "data": <T> }`. On error, `code` = HTTP status and `data` is `null` (e.g. `{ "code": 404, "message": "project not found", "data": null }`).

More detail: [`api-reference.md`](./api-reference.md) · [`access-model.md`](./access-model.md). A runnable client: [`examples/consumer.mjs`](../../examples/consumer.mjs).

## Concepts

| Concept | Meaning |
|---|---|
| **Project** | A consuming app (e.g. `snapshot-kb`). Owns buckets and API keys. |
| **API Key** | Per-project credential for the consumer API. Format `uss_<48 hex>`. The full secret is shown **once** when created. Sent in the `X-API-Key` header (or `Authorization: Bearer <key>`). |
| **Bucket** | A MinIO bucket owned by a project. `visibility` = `public` (anonymous read) or `private` (presigned URLs only). |
| **Object** | A stored file. Has a `key` (path), `content_type`, `size_bytes`, `sha256` (for dedup), `visibility`. |

## Two roles, two auth methods

| Role | Auth | Scope |
|---|---|---|
| **Admin** (console operator) | `POST /api/auth/login` → JWT, sent as `Authorization: Bearer <jwt>` | Manages projects / buckets / API keys / views audit (`/api/admin/*`) |
| **Consumer** (your app) | API key, sent as `X-API-Key: <key>` | Operates on objects **within the key's project** (`/api/objects/*`, `/api/whoami`) |

See [`access-model.md`](./access-model.md) for public/private buckets, presigned URLs, and how object URLs are formed.

## Quickstart (consumer)

1. **Admin** creates a project, a bucket, and an API key in the console (or via the admin API) — copy the secret shown once.
2. **Your app** uploads a file with that key:

```bash
curl -X POST http://8.153.163.82:8803/api/objects \
  -H "X-API-Key: uss_xxxxxxxxxxxxxxxx..." \
  -F "file=@/path/to/screenshot.png" \
  -F "bucket=my-bucket"
```

```json
{
  "code": 0, "message": "ok",
  "data": {
    "object": { "id": 7, "obj_key": "2026/08/04/<uuid>.png", "sha256": "…", "size_bytes": 184320, "visibility": "private", "created_at": "…" },
    "deduped": false,
    "url": "http://8.153.163.82:8804/my-bucket/2026/08/04/<uuid>.png?X-Amz-Signature=…"
  }
}
```

3. Use `data.url` to display/serve the object (public bucket → a stable direct URL; private bucket → a short-lived signed URL). List/read/delete with the same key — see [`api-reference.md`](./api-reference.md).

## Notes & limits

- **Max upload size:** 100 MB (`multipart/form-data`).
- **Dedup:** uploading a file whose `sha256` already exists in the same bucket returns the existing object with `deduped: true` (no re-upload).
- **Object key:** auto-generated as `yyyy/mm/dd/<uuid><ext>` unless you pass your own `key`. A client `key` that already exists in the bucket → `409`.
- **Scoping:** a consumer API key can only touch objects in **its own project**; cross-project IDs return `404`.
- **Object URLs** are generated against the service's **public** MinIO endpoint, so they're reachable from browsers/other machines (see [`access-model.md`](./access-model.md)).
