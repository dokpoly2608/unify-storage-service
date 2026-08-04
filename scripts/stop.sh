#!/usr/bin/env bash
# Stop the full stack: the backend process + the MinIO container.
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
# shellcheck source=compose.sh
source "$(dirname "$0")/compose.sh"
if [ -f .env ]; then set -a; source .env; set +a; fi

if [ -f .pids/backend.pid ]; then
  PID="$(cat .pids/backend.pid)"
  kill "$PID" 2>/dev/null || true
  for i in 1 2 3 4 5; do ps -p "$PID" >/dev/null 2>&1 || break; sleep 0.3; done
  kill -9 "$PID" 2>/dev/null || true
  rm -f .pids/backend.pid
fi
# port fallback
lsof -ti:"${BACKEND_PORT:-3046}" 2>/dev/null | xargs kill -9 2>/dev/null || true

echo "[uss] stopping containers..."
dc down
echo "[uss] stopped."
