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
