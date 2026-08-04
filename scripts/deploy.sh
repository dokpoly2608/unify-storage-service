#!/usr/bin/env bash
# Deploy the full stack to a remote host over SSH.
#
# Code is rsync'd (node_modules/.git/data/dist/.env all excluded). The remote host
# keeps its OWN .env (never synced — secrets stay off this machine). start.sh on the
# remote sources that .env; to override per-deploy, pass env inline, e.g.:
#   ssh "$DEPLOY_HOST" "cd '$DEPLOY_DIR' && BACKEND_PORT=8080 bash scripts/start.sh"
#
# Prereqs on the remote: node >=20, pnpm, docker (OrbStack), rsync.
# Usage: DEPLOY_HOST=lic_mba bash scripts/deploy.sh
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

DEPLOY_HOST="${DEPLOY_HOST:-lic_mba}"
DEPLOY_DIR="${DEPLOY_DIR:-projects/uss}"

echo "[deploy] rsync -> ${DEPLOY_HOST}:${DEPLOY_DIR}"
rsync -az --delete \
  --exclude node_modules --exclude .git --exclude data --exclude dist \
  --exclude .pids --exclude logs --exclude .env \
  ./ "${DEPLOY_HOST}:${DEPLOY_DIR}/"

echo "[deploy] remote: pnpm install + start"
ssh "${DEPLOY_HOST}" "cd '${DEPLOY_DIR}' && pnpm install && bash scripts/start.sh"

echo "[deploy] done. Remote logs: ssh ${DEPLOY_HOST} \"cd '${DEPLOY_DIR}' && bash scripts/log.sh --once\""
