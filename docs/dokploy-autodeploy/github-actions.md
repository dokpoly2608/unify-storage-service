# Writing the GitHub Actions workflow

The workflow's only job is to **POST Dokploy's deploy webhook** when you push. The actual build/deploy happens on Dokploy (it re-clones your repo and rebuilds).

## The workflow file

Location: `.github/workflows/deploy.yml` in the repo. Full annotated version:

```yaml
name: deploy
# On push to master, trigger a Dokploy redeploy of the Compose service via its webhook
# (the app is git-backed: Dokploy re-clones + rebuilds). The webhook URL (with its
# refresh token) is stored in the DOKPLOY_WEBHOOK_URL repo secret.
on:
  push:
    branches: [master]
    paths-ignore:          # doc-only changes shouldn't trigger a rebuild
      - "**/*.md"
      - "docs/**"
  workflow_dispatch:       # allow manual runs from the Actions tab

jobs:
  dokploy:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Dokploy deploy
        run: |
          set -e
          code=$(curl -s -o /tmp/res -w "%{http_code}" -X POST \
            -H "X-GitHub-Event: push" \
            -H "Content-Type: application/json" \
            -d '{"ref":"refs/heads/master"}' \
            "${{ secrets.DOKPLOY_WEBHOOK_URL }}")
          echo "webhook HTTP $code"; cat /tmp/res
          if [ "$code" != "200" ] && [ "$code" != "202" ]; then
            echo "::error::Dokploy webhook returned HTTP $code"; exit 1
          fi
```

## Key points

- **Trigger** — `push` to `master`. Add `paths-ignore` for docs/assets so a README edit doesn't rebuild the image. `workflow_dispatch` lets you run it manually from the GitHub Actions tab.
- **The webhook call** — `POST` to the URL in `secrets.DOKPLOY_WEBHOOK_URL` (format `http://<dokploy-host>:<port>/api/deploy/compose/<refreshToken>` for a Compose service, `/api/deploy/<refreshToken>` for an Application). The `X-GitHub-Event: push` header makes Dokploy treat it as a GitHub push event. The JSON body is optional (Dokploy parses it for the commit message/title but doesn't require it).
- **Success/failure** — capture the HTTP code with `curl -w "%{http_code}"` and fail the job (`exit 1`) on non-2xx, so a broken webhook shows up red in the Actions UI. Dokploy returns `400` if `autoDeploy` is off for the service, `404` if the refreshToken is wrong.
- **The secret** — `DOKPLOY_WEBHOOK_URL` holds the **full** webhook URL (including the refreshToken). Never commit it.

## Set the secret

```bash
# <refreshToken> comes from Dokploy — see dokploy-setup.md "Obtain the webhook URL"
gh secret set DOKPLOY_WEBHOOK_URL \
  --body "http://8.153.163.82:8300/api/deploy/compose/<refreshToken>" \
  -R dokploy2608/unify-storage-service
gh secret list -R dokpoly2608/unify-storage-service   # verify
```

## Extend it (optional)

Because it's a normal workflow, you can add steps before the trigger — e.g. lint/test/build artifacts/notify:

```yaml
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - name: Trigger Dokploy deploy
        run: /* …same curl… */
```

This is the main reason to prefer Actions over a bare repo webhook: you can gate the deploy on tests, or run other CI, in the same pipeline.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `curl` returns empty / connection refused | the `DOKPLOY_WEBHOOK_URL` secret is unset or malformed — `gh secret list` + re-set it |
| HTTP `400` "Automatic deployments are disabled" | turn **autoDeploy ON** for the service in Dokploy |
| HTTP `404` "Compose Not Found" | wrong refreshToken in the URL — re-fetch it (see dokploy-setup.md) |
| GitHub warns "webhook uses http" | informational only; HTTP webhooks are allowed |
| Push didn't trigger a run | the changed files all matched `paths-ignore` (e.g. only `.md`) — expected; or the branch isn't `master` |
