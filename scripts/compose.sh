#!/usr/bin/env bash
# Resolve the compose binary: prefer the `docker compose` v2 plugin, fall back to the
# standalone `docker-compose` v1 (which some OrbStack installs ship instead of v2).
# Source this from other scripts and call `dc ...` instead of `docker compose ...`.
dc() {
  if docker compose version >/dev/null 2>&1; then
    docker compose "$@"
  else
    docker-compose "$@"
  fi
}
