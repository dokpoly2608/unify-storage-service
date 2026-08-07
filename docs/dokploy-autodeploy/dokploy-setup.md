# Dokploy-side setup (what to configure, and how)

Everything you must do **on Dokploy** so that a git-backed service exists, is reachable, and exposes a deploy webhook that the Actions workflow can call. Two ways to do each step: the **dashboard UI** (browser) or the **API** (curl — useful to automate or when the UI is awkward, e.g. the CodeMirror env editor).

## Prerequisites / topology (this setup)

- Dokploy runs on a remote Mac (`lic_mba`), exposed at **`http://8.153.163.82:8300`** (the Aliyun box `8.153.163.82` only runs `frps`, the frp server; it tunnels to the Mac). Admin: `busy.li@foxmail.com`.
- Apps deploy to the Docker host **`m5bp_OrbStack_ubuntu`** (an OrbStack Ubuntu VM, reachable as `ssh orb`). They come up as plain `docker compose` services (names like `demo-<app>-<rand>-<service>-1`).
- **No domain, no TLS** (hard rule): a service is made public by publishing a host port on the VM and adding an **frpc** tunnel that maps it to `8.153.163.82:<port>`. frps `allowPorts` is `8000-10000`; 8800-8802 are taken, we use **8803** (app) and **8804** (MinIO).
- The repo is **public** on GitHub — Dokploy's "Git" provider clones it over HTTPS with no auth.

## 1. Push the code to a public repo

```bash
gh repo create <org>/<repo> --public --source=. --remote=origin --push
# (gotcha: if `git push` hangs on macOS, the osxkeychain credential helper is stuck —
#  push with an inline token instead:)
git push "https://x-access-token:$(gh auth token)@github.com/<org>/<repo>.git" master
```

## 2. Create a git-backed Compose service

**Dashboard:** Projects → `demo` → Create Service → **Compose**. Name it, pick Server = `m5bp_OrbStack_ubuntu`, Create. Then General → Provider = **Git** → Repository URL, Branch, and **Compose Path** (e.g. `./docker-compose.dokploy.yml`).

**API (more reliable for the compose path / env):**
```bash
DOK=http://8.153.163.82:8300
CK=/tmp/dk.cookie
curl -s -c "$CK" -X POST "$DOK/api/auth/sign-in/email" -H 'Content-Type: application/json' \
  -d '{"email":"busy.li@foxmail.com","password":"<pw>"}' >/dev/null      # better-auth login

# (create the empty service once in the UI to get a composeId, then configure via API:)
CID=<composeId>
curl -s -b "$CK" -X POST "$DOK/api/trpc/compose.update" -H 'content-type: application/json' \
  --data-binary "$(node -e 'console.log(JSON.stringify({json:{composeId:process.argv[1],sourceType:"git",customGitUrl:"https://github.com/<org>/<repo>",customGitBranch:"master",composePath:"./docker-compose.dokploy.yml"}}))' "$CID")"
```

> **Gotcha — Compose Path:** in the dashboard the path textbox can concatenate with the default `./docker-compose.yml`, producing `./docker-compose.yml./docker-compose.dokploy.yml` → "Compose file not found". Fix it to the exact path via the `compose.update` API call above.

## 3. Set environment variables

**Dashboard:** the service → Environment tab (a CodeMirror editor; paste KEY=VALUE lines, Save).

**API (avoids the CodeMirror editor):**
```bash
# read current, edit, save back
curl -s -b "$CK" "http://$DOK:8300/api/trpc/compose.one?input=$(node -e 'process.stdout.write(encodeURIComponent(JSON.stringify({json:{composeId:process.argv[1]}})))' "$CID")" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).result.data.json.env))' > /tmp/env.txt
# …edit /tmp/env.txt…
node -e 'const fs=require("fs");fs.writeFileSync("/tmp/b.json",JSON.stringify({json:{composeId:process.argv[1],env:fs.readFileSync("/tmp/env.txt","utf8")}}))' "$CID"
curl -s -b "$CK" -X POST "$DOK/api/trpc/compose.saveEnvironment" -H 'content-type: application/json' --data-binary @/tmp/b.json
```

> **Gotcha — `#` is an inline comment:** Dokploy's env writing strips `value#…` (e.g. a DB password ending in `#26` becomes `…8850` → auth fails). **Avoid `#` (and other shell-special chars) in secret values.** For a DB password, create a user with a hex/alphanumeric password instead of reusing one containing `#`.

## 4. Deploy + watch the build

```bash
# trigger
curl -s -b "$CK" -X POST "$DOK/api/trpc/compose.deploy" -H 'content-type: application/json' \
  --data-binary "$(node -e 'console.log(JSON.stringify({json:{composeId:process.argv[1]}}))' "$CID")"

# latest deployment status
curl -s -b "$CK" "http://$DOK:8300/api/trpc/deployment.allByCompose?input=$(node -e 'process.stdout.write(encodeURIComponent(JSON.stringify({json:{composeId:process.argv[1]}})))' "$CID")"
#   → result.data.json[0].status  ("running" | "done" | "error")

# read the build/deploy log (runs `tail` on the host)
curl -s -b "$CK" "http://$DOK:8300/api/trpc/deployment.readLogs?input=$(node -e 'process.stdout.write(encodeURIComponent(JSON.stringify({json:{deploymentId:"<id>",tail:120}})))')"
```

## 5. Expose it publicly (host port + frpc)

Publish the container port on the VM host (in the compose `ports:`, e.g. `8803:3046`), then add an frpc tunnel on the VM and restart frpc:

```bash
printf '\n[[proxies]]\nname = "uss"\ntype = "tcp"\nlocalIP = "127.0.0.1"\nlocalPort = 8803\nremotePort = 8803\n' \
  | ssh orb 'sudo tee -a /etc/frp/frpc.toml > /dev/null'
ssh orb 'sudo systemctl restart frpc'
curl -s http://8.153.163.82:8803/api/health        # verify it's public
```

## 6. Obtain the deploy webhook URL (this is what Actions calls)

The webhook is `http://<dokploy>:8300/api/deploy/compose/<refreshToken>` (Compose) or `/api/deploy/<refreshToken>` (Application). The `refreshToken` is per-service:

```bash
curl -s -b "$CK" "http://$DOK:8300/api/trpc/compose.one?input=$(node -e 'process.stdout.write(encodeURIComponent(JSON.stringify({json:{composeId:process.argv[1]}})))' "$CID")" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log("refreshToken:",JSON.parse(s).result.data.json.refreshToken))'
# → webhook URL = http://8.153.163.82:8300/api/deploy/compose/<refreshToken>
```

In the dashboard it's also shown on the service's General/Advanced tab ("Webhooks"/"Deploy webhook"). **autoDeploy must be ON** (it's on by default) or the webhook returns `400`.

Put that URL into the GitHub secret `DOKPLOY_WEBHOOK_URL` (see `github-actions.md`). Test it directly:
```bash
curl -X POST -H "X-GitHub-Event: push" "http://8.153.163.82:8300/api/deploy/compose/<refreshToken>"
```

## Data persistence & avoiding accidental data loss

This service is **stateful**: uploaded objects live in MinIO, inside a Docker named volume. (The DB is a managed cloud MySQL, so it is **not** at risk on redeploy.) Know where the files really live and what can destroy them.

### Where the files actually live

MinIO's `/data` is a named volume — but its **real** name is not what `docker-compose.dokploy.yml` declares:

```yaml
# in the repo file:
name: uss-dokploy          # ← you'd expect the volume "uss-dokploy_minio-data"
volumes:
  minio-data:               # ← …but it's actually named after the appName, see below
```

**Dokploy overrides the compose project name with the service's `appName`** (equivalent to `docker compose -p <appName>`), so the top-level `name:` field is ignored. The real project is the appName `demo-uss-lhfkeu`, and the real volume is:

```
demo-uss-lhfkeu_minio-data     # = <appName>_<volumeName>
```

Verify on the host (read-only):
```bash
ssh orb 'sudo docker volume ls | grep minio'
# local   demo-uss-lhfkeu_minio-data

ssh orb 'sudo docker inspect --format "{{range .Mounts}}{{.Name}} -> {{.Destination}}{{println}}{{end}}" demo-uss-lhfkeu-minio-1'
# demo-uss-lhfkeu_minio-data -> /data
```

### Why a normal redeploy is safe

Every push / "Deploy" click just runs `docker compose up -d` (optionally `--build`). That only **recreates containers** and **re-attaches the same named volume** — it never deletes volumes. So a redeploy keeps every file, even when the image is rebuilt.

The single stability assumption: **the appName must not change.** The appName is fixed for the lifetime of the Compose service, which holds as long as you don't delete the service.

### What CAN destroy the files — avoid these

| # | Action | Effect |
|---|---|---|
| 1 | **Delete + re-create** the Compose service in Dokploy | Generates a new random appName → a **new empty volume**; old data is orphaned (recoverable by manually re-mounting the old volume name, but the new service can't see it). The #1 way people lose data. |
| 2 | `docker compose down -v` (note the **`-v`**) on this project | Deletes the named volume → **all files gone** |
| 3 | `docker volume rm demo-uss-lhfkeu_minio-data` | Same — direct volume deletion |
| 4 | `docker volume prune` / `docker system prune --volumes` | Deletes every volume not mounted by a *running* container — catches this volume during any stop/recreate gap |
| 5 | VM disk failure / the volume directory deleted on the host | Physical loss; **no backup currently exists** |

### Safe-operation rules

1. **Redeploy only — never delete + re-create the service.** To change config, edit the service's env / compose path in place. Deleting the service is the easiest way to lose data.
2. **Never run `down -v`** against the `demo-uss-lhfkeu` project. Plain `docker compose down` (no `-v`) is fine if you must stop it.
3. **Never run `docker volume prune` or `docker system prune --volumes`** on this host.
4. **Back up the volume before touching the service.** One-off tarball snapshot:
   ```bash
   ssh orb 'sudo mkdir -p $HOME/backups && sudo docker run --rm \
     -v demo-uss-lhfkeu_minio-data:/data:ro \
     -v $HOME/backups:/backup \
     alpine tar czf /backup/uss-minio-$(date +%F).tgz -C /data .'
   ```
   Restore path: a freshly created service can mount the old volume by its real name (`demo-uss-lhfkeu_minio-data`), or you re-import the tarball into the new volume.
5. **Pin the MinIO image tag.** `quay.io/minio/minio:latest` can drift across deploys (pulling a new major version). Replace with a fixed `RELEASE.YYYY-MM-DD...` tag to avoid surprise format/behavior changes.
6. **Mind the current SLA.** This is single-node, single-disk, **zero backup**. For anything you truly can't lose, schedule periodic volume backups off the VM (rsync the tarball to object storage or another host).

## API reference (cheat-sheet)

All under `http://8.153.163.82:8300`; auth = the session cookie from `/api/auth/sign-in/email` (better-auth). tRPC body shape is `{json:{...}}`; queries are `GET ?input=<urlencode({"json":{...}})>`.

| Procedure | Input | Purpose |
|---|---|---|
| `compose.one` | `{composeId}` | read service (env, composePath, source, **refreshToken**, status) |
| `compose.update` | `{composeId, sourceType, customGitUrl, customGitBranch, composePath}` | configure git source / compose path |
| `compose.saveEnvironment` | `{composeId, env}` | set the env-var block |
| `compose.deploy` | `{composeId, title?}` | queue a deploy |
| `deployment.allByCompose` | `{composeId}` | list deployments (status, logPath) |
| `deployment.readLogs` | `{deploymentId, tail}` | tail the build/deploy log |

## Gotchas summary

| # | Problem | Fix |
|---|---|---|
| 1 | "Compose file not found" | compose path got mangled (`./docker-compose.yml./your.yml`); set exact path via `compose.update` |
| 2 | DB/service auth fails after deploy | env value had `#` → truncated; use `#`-free secret values |
| 3 | `git push` hangs on macOS | osxkeychain credential helper stuck; push with inline `gh auth token` |
| 4 | webhook `400` | autoDeploy is off for the service |
| 5 | webhook `404` | wrong/old refreshToken; re-fetch from `compose.one` |
| 6 | service up but not reachable | no published host port, or frpc proxy missing / not restarted |
| 7 | files "vanished" / a new empty volume after a service change | Dokploy forces compose project name = appName, so the real volume is `demo-uss-lhfkeu_minio-data` (NOT `uss-dokploy_minio-data`); deleting+recreating the service spawns a new appName + new empty volume — **redeploy instead, never delete+recreate**. See "Data persistence" above |
