# Access Model & Object URLs

How authentication, bucket visibility, and object URLs work — so you know whether a URL is anonymous, signed, long-lived, or short-lived.

## Authentication

- **Admin (console):** `POST /api/auth/login` with username/password → a JWT. Send it as `Authorization: Bearer <jwt>` for `/api/admin/*`. Used by the web console and any admin scripting.
- **Consumer (your app):** a per-project **API key** (`uss_<48 hex>`). Send as `X-API-Key: <key>` (or `Authorization: Bearer <key>`). The key resolves to one project; the consumer API (`/api/objects/*`) only ever sees that project. Keys can be `active`/`revoked` and may carry `scopes` (future).

## Bucket visibility

Each bucket is `public` or `private`. This controls **how objects are read**, not how they're uploaded (upload always needs an API key).

| Visibility | Anonymous read? | Object URL served | Use when |
|---|---|---|---|
| `public` | ✅ yes | **direct** URL — stable, no expiry: `http://<public-minio>/<bucket>/<key>` | assets you display freely (screenshots, images) |
| `private` | ❌ no | **presigned** URL — signed GET, expires (default 1h) | anything that shouldn't be world-readable |

The MinIO anonymous-read policy is applied when a bucket is created/toggled, so the visibility you set is enforced at the storage layer.

## Object URLs

Every endpoint that returns an object includes a `url`:

- **public bucket** → `url` is the direct, permanent public URL.
- **private bucket** → `url` is a freshly presigned GET (1h). `GET /api/objects/:id/presign` always returns a fresh signed URL (1h) regardless of visibility.

URLs are generated against the service's **public** MinIO endpoint (e.g. `http://8.153.163.82:8804` in the deployed setup), so they're resolvable from browsers and other machines. The app itself talks to MinIO over the internal network — only the **URLs it hands out** use the public endpoint.

> Practical tip: if you display images, put them in a **public** bucket and store the returned `url` directly. If access must be controlled, use a **private** bucket and request a fresh presigned URL each time the user views the object.

## IP allowlist

An IP allowlist is part of the design (rules stored per-project in `ip_whitelist_rules`). Enforcement is intended at the **nginx/reverse-proxy edge** (or app layer) — not yet wired into this deployment. When enabled, it complements (not replaces) the API-key + visibility controls above.

## What a consumer can and can't do

- ✅ Upload/list/read/delete objects **in the API key's own project**.
- ❌ Create projects/buckets/keys (admin only), or touch another project's objects (returns `404`).
- ❌ Forge a URL for a private object without a valid signature (MinIO rejects it).
