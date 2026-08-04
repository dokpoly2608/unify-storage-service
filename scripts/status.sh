#!/usr/bin/env bash
# Show status of the stack.
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
# shellcheck source=compose.sh
source "$(dirname "$0")/compose.sh"

if [ -f .pids/backend.pid ]; then
  PID="$(cat .pids/backend.pid)"
  if ps -p "$PID" >/dev/null 2>&1; then
    echo "backend: up (pid $PID)"
  else
    echo "backend: down (stale .pids/backend.pid)"
  fi
else
  echo "backend: not started"
fi
echo
dc ps
