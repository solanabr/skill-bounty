#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

resolver="validation/resolve-node-bin.sh"

resolved="$(bash "$resolver")"
"$resolved" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'

if command -v pnpm >/dev/null 2>&1; then
  pnpm_dir="$(cd "$(dirname "$(command -v pnpm)")" && pwd -P)"
  restricted_path="$pnpm_dir:/usr/bin:/bin"
  if PATH="$restricted_path" command -v pnpm >/dev/null 2>&1 &&
    ! PATH="$restricted_path" command -v node >/dev/null 2>&1; then
    restricted_resolved="$(PATH="$restricted_path" bash "$resolver")"
    "$restricted_resolved" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'
  fi
fi
