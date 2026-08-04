#!/usr/bin/env bash
# Stop the Unify Storage Service stack.
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "[uss] stopping containers..."
docker compose down
echo "[uss] stopped."
