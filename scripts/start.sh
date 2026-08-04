#!/usr/bin/env bash
# Start the full Unify Storage Service stack:
#   1. build web (-> packages/web/dist) + backend (-> packages/backend/dist)
#   2. bring up the MinIO container
#   3. run the backend (serves /api + the web console) as a background process
# Env comes from .env (gitignored) if present, or may be injected by the caller
# (remote deploy). All config is env-driven — no secrets are read from the repo.
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
# shellcheck source=compose.sh
source "$(dirname "$0")/compose.sh"

if [ -f .env ]; then set -a; source .env; set +a; fi
mkdir -p .pids logs

echo "[uss] building web console (see logs/build.log)..."
pnpm --filter @uss/web build >logs/build.log 2>&1

echo "[uss] starting MinIO container..."
dc up -d minio

echo "[uss] starting backend (tsx)..."
nohup pnpm --filter @uss/backend exec tsx src/index.ts >logs/backend.log 2>&1 &
echo $! >.pids/backend.pid

# wait for readiness (fail loudly if the backend doesn't come up)
PORT="${BACKEND_PORT:-3046}"
ready=no
for i in $(seq 1 40); do
  curl -sf "http://localhost:${PORT}/api/health" >/dev/null 2>&1 && { ready=yes; break; }
  sleep 0.5
done
if [ "$ready" != yes ]; then
  echo "[uss] FAILED to start backend — see logs/backend.log:"
  tail -n 25 logs/backend.log || true
  exit 1
fi

cat <<EOF
[uss] stack is up.
  App + API:  http://localhost:${PORT}
  MinIO API:  http://localhost:${MINIO_PORT:-9000}
  MinIO UI:   http://localhost:${MINIO_CONSOLE_PORT:-9001}
EOF
