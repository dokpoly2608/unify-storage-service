#!/usr/bin/env bash
# Tail logs: backend + MinIO container.
# Usage: ./scripts/log.sh [--once]
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
# shellcheck source=compose.sh
source "$(dirname "$0")/compose.sh"

if [ "${1:-}" = "--once" ]; then
  [ -f logs/backend.log ] && tail -n 80 logs/backend.log
  dc logs --tail=80 minio
else
  [ -f logs/backend.log ] && tail -n 50 logs/backend.log
  echo "---- (following backend.log + minio, Ctrl-C to stop) ----"
  tail -F logs/backend.log & dc logs -f --tail=50 minio
fi
