# Dokploy Auto-Deploy via GitHub Actions

How we make a `git push` automatically redeploy a service on a self-hosted **Dokploy** instance — by having a GitHub Actions workflow call Dokploy's deploy webhook. Reusable for any git-backed Dokploy service (Compose or Application).

## The flow

```
git push (master)
   │
   ▼
GitHub Actions (ubuntu runner, ~7–15s)
   │  curl -X POST  http://<dokploy>/api/deploy/compose/<refreshToken>
   ▼
Dokploy webhook  (autoDeploy must be ON)
   │  re-clone repo → rebuild image → docker compose up -d --build
   ▼
Service live on the Dokploy host, exposed via frp → public IP:port
```

Dokploy is git-backed: it re-clones the repo and rebuilds on each deploy, so the deployed container always matches the pushed commit. The webhook just *triggers* that redeploy.

## Documents

- [`github-actions.md`](./github-actions.md) — how to write the Actions workflow (annotated YAML, the secret, paths-ignore, how to add CI steps, troubleshooting).
- [`dokploy-setup.md`](./dokploy-setup.md) — what to configure **on the Dokploy side** (create the service, git source, env, exposed port, frpc tunnel, and how to obtain the webhook URL) — via the dashboard **or** via the API (curl).

## Current effect on THIS project

| Item | Value |
|---|---|
| Repo / branch | `github.com/dokploy2608/unify-storage-service` · `master` |
| Dokploy service | Compose `Unify Storage` (appName `demo-uss-lhfkeu`), server `m5bp_OrbStack_ubuntu` |
| Workflow | `.github/workflows/deploy.yml` |
| Trigger | push to `master`, **ignoring doc-only changes** (`**/*.md`, `docs/**`); plus `workflow_dispatch` for manual runs |
| Secret | `DOKPLOY_WEBHOOK_URL` = `http://8.153.163.82:8300/api/deploy/compose/<refreshToken>` |
| Result | a non-doc push → Actions run (~7–15s) → Dokploy re-clones + rebuilds + redeploys the `app` + `minio` containers → live at `http://8.153.163.82:8803` (app) and `:8804` (MinIO) |
| MinIO data | Named volume **`demo-uss-lhfkeu_minio-data`** — files survive every redeploy. ⚠️ Dokploy sets the compose project name = the service **appName** (`demo-uss-lhfkeu`), overriding the file's `name: uss-dokploy`, so the real volume uses the appName. See [`dokploy-setup.md`](./dokploy-setup.md) "Data persistence". |
| Doc-only push | skips the Actions run (no rebuild) |
| Manual redeploy | GitHub → Actions → "Run workflow", or call the webhook directly, or click Deploy in Dokploy |

> The webhook URL contains the service `refreshToken` — anyone who has it can trigger deploys, so it lives in a GitHub **secret**, never in the repo.

> ⚠️ **Don't accidentally wipe the stored files.** Objects live in the named volume `demo-uss-lhfkeu_minio-data`. A normal redeploy is safe, but **deleting + recreating the Compose service** (new appName → new empty volume), `docker compose down -v`, `docker volume prune`, or `docker system prune --volumes` will lose them. Full rules + a backup snippet: [`dokploy-setup.md`](./dokploy-setup.md) → "Data persistence & avoiding accidental data loss".

## Alternative (not used here)

A pure **GitHub repository webhook** pointed straight at Dokploy skips Actions entirely (GitHub → Dokploy directly, no workflow file, no runner). See the comparison in the project root [`README.md`](../../README.md) "GitHub Actions vs repository webhook".
