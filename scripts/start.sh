#!/usr/bin/env bash
# Start the Unify Storage Service stack. Phase 1: bring up the MinIO container.
# (Phase 3 will also launch the backend + web Node processes here.)
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

# Load env (gitignored .env). For remote deploy, env may already be injected —
# sourcing a missing .env is skipped so this still works.
if [ -f .env ]; then set -a; source .env; set +a; fi

echo "[uss] starting MinIO container..."
docker compose up -d minio

cat <<EOF
[uss] MinIO is up.
  API:     http://localhost:${MINIO_PORT:-9000}
  Console: http://localhost:${MINIO_CONSOLE_PORT:-9001}
           (sign in with MINIO_ROOT_USER / MINIO_ROOT_PASSWORD from .env)
EOF
