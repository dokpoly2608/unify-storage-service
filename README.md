# Unify Storage Service (USS)

A self-hosted, CDN-like object storage service built on **MinIO**, with a multi-project management gateway on top.

- **MinIO** stores object bytes (screenshots, JSON, arbitrary files) via an S3-compatible API.
- **MySQL** (`minio_storage`) stores the application's own metadata: projects, API keys, buckets, object index, audit logs, IP-allowlist rules, admin users.
- **Web system** = admin console (manage buckets / objects / keys / policies / allowlist / audit) + a programmatic API (consumers like `snapshot-kb` upload/download with a per-project API key) + access distribution (public direct read / private presigned URLs).

## Architecture references

| Aspect | Reference repo | Choice |
|---|---|---|
| Language / monorepo | `dfp_rule_workbench` | TypeScript + pnpm workspaces |
| Backend layering | `dfp_rule_workbench` | Koa 3 + `controller → service → dao → db` |
| DB access | `dfp_rule_workbench` | Prisma 7 + Kysely hybrid over MySQL (mysql2) |
| Storage client | `dfp_rule_workbench` | minio SDK behind a `StorageClient` interface |
| Library versions / start-stop scripts | `task_trace` | Koa 3 / Vite 7 / React 19 / Tailwind 4; bash `start|stop|status|log` with PID files |
| Access control | — | bucket-level public/private + presigned GET for private + nginx IP allowlist |

## Workspace layout

```
packages/
  backend/         @uss/backend         Koa 3 API (controller/service/dao)
  shared/          @uss/shared          shared types & constants
  storage-client/  @uss/storage-client  MinIO/S3 client wrapper
  web/             @uss/web             React 19 + Vite admin console
```

## Quick start (local dev)

```bash
pnpm install
cp .env.example .env        # then fill in real values (DB creds, generated MinIO/JWT secrets)
pnpm dev                    # backend (default :3046) + web (:5146)
```

MinIO runs as a container (OrbStack/Docker). See `docker-compose.yml` and `scripts/`.

## Security

- **No secrets in git.** `.env` is gitignored; only `.env.example` (placeholders) is tracked. All credentials are read from environment variables.
- **Remote deployment** injects env at runtime (e.g. `set -a; source .env; set +a`, inline `KEY=VAL`, or `--env-file`). The same code runs locally and remotely.

## Status

See `TODO` tracking in the task list. Phased delivery: repo skeleton → MinIO → DB layer → backend → auth → core domain → web console → nginx/deploy → consumer integration.
