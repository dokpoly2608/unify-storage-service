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

## Consumers (how an app integrates)

> Developer docs (concepts, full API reference, access model): **[`docs/developer/`](docs/developer/)**

Any app (e.g. `snapshot-kb`) uses the service with a single project API key:

1. In the console: create a **project**, a **bucket** (public or private), and an **API key** — copy the secret shown once.
2. From the app, call the consumer API with `X-API-Key: <secret>`:
   - `POST /api/objects` (multipart `file` + `bucket` field) → upload (sha256 dedup); response includes a `url` (public direct, or a short-lived presigned GET for private buckets).
   - `GET /api/objects` → list this project's objects.
   - `GET /api/objects/:id` → object + access `url`.
   - `GET /api/objects/:id/presign` → fresh presigned GET.
   - `DELETE /api/objects/:id` → delete.

A zero-dependency reference client is in [`examples/consumer.mjs`](examples/consumer.mjs) (Node 20 globals only: `fetch` + `FormData`). Verified end-to-end: upload → list → read-back with byte-exact match.

## Deployment (Dokploy) & Auto-deploy

> Detailed, reusable guide (workflow, Dokploy setup, current effect): **[`docs/dokploy-autodeploy/`](docs/dokploy-autodeploy/)**

The service runs on a self-hosted **Dokploy** (Docker Swarm on an OrbStack VM), exposed through frp tunnels on the public Aliyun host `8.153.163.82` (no domain / no TLS — raw IP:port over HTTP, by design):

- App + admin console: `http://8.153.163.82:8803`
- MinIO (public object URLs, both public + private presigned): `http://8.153.163.82:8804`
- Repo: `github.com/dokpoly2608/unify-storage-service` (branch `master`), deployed as a git-backed **Compose** service (`docker-compose.dokploy.yml` + `Dockerfile`, app + MinIO).
- Object URLs use the public MinIO endpoint via `MINIO_PUBLIC_ENDPOINT` (the app still talks to MinIO internally over the compose network, so it stays fast).

### Auto-deploy on push — current: GitHub Actions

`.github/workflows/deploy.yml` — on push to `master` (ignoring doc-only changes) a GitHub Actions run POSTs the Dokploy deploy webhook (repo secret `DOKPLOY_WEBHOOK_URL` = `http://8.153.163.82:8300/api/deploy/compose/<refreshToken>`). Dokploy re-clones, rebuilds, redeploys. Verified end-to-end.

### Alternative: pure GitHub repository webhook (no Actions)

Skip the workflow and point the repo's own webhook straight at Dokploy — GitHub calls Dokploy on push, no runner involved:

```bash
gh api repos/dokpoly2608/unify-storage-service/hooks -X POST \
  -f name=web -f active=true \
  -f events[]=push \
  -f "config[url]=http://8.153.163.82:8300/api/deploy/compose/<refreshToken>" \
  -f "config[content_type]=json"
# then disable/remove .github/workflows/deploy.yml so you don't double-deploy
```

### GitHub Actions vs repository webhook

| | GitHub Actions (current) | Repository webhook (alternative) |
|---|---|---|
| Trigger path | push → Actions runner → curl Dokploy webhook | push → GitHub → Dokploy directly |
| Files in repo | `.github/workflows/deploy.yml` | none (set in GitHub repo settings) |
| Credentials | repo secret `DOKPLOY_WEBHOOK_URL` | the refreshToken lives in the webhook URL |
| Extra hop / cost | one Actions run (~15s, free tier) | none |
| Can add CI steps (lint/test/notify/build artifacts) | yes | no — pure trigger |
| Visibility / version control | workflow file in repo | GitHub settings only |
| How to switch | edit the workflow | `gh api` add the hook + delete the workflow |

Pick **Actions** if you might add CI steps later (tests, lint, build notifications). Pick the **bare webhook** for the simplest, zero-file trigger.

## Status

See `TODO` tracking in the task list. Phased delivery: repo skeleton → MinIO → DB layer → backend → auth → core domain → web console → nginx/deploy → consumer integration.
