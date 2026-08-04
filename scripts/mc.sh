#!/usr/bin/env bash
# Wrap the MinIO client (mc) against the running MinIO via the compose network.
# The first argument should usually be `alias set uss http://minio:9000 ...`.
# Usage examples:
#   ./scripts/mc.sh alias set uss http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
#   ./scripts/mc.sh mb --ignore-existing uss/my-bucket
#   ./scripts/mc.sh ls uss
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
# shellcheck source=compose.sh
source "$(dirname "$0")/compose.sh"

if [ -f .env ]; then set -a; source .env; set +a; fi

exec dc --profile cli run --rm mc "$@"
