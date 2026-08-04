#!/usr/bin/env bash
# Tail logs. Phase 1: MinIO. (Phase 3 will also tail backend/web logs.)
# Usage: ./scripts/log.sh [--once]   (default: follow)
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

if [ "${1:-}" = "--once" ]; then
  docker compose logs --tail=100 minio
else
  docker compose logs -f --tail=100 minio
fi
