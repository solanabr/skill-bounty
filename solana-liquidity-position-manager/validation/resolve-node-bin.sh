#!/usr/bin/env bash
set -euo pipefail

if [[ -n "${NODE_BIN:-}" ]]; then
  if [[ -x "$NODE_BIN" ]]; then
    printf '%s\n' "$NODE_BIN"
    exit 0
  fi
  if command -v "$NODE_BIN" >/dev/null 2>&1; then
    command -v "$NODE_BIN"
    exit 0
  fi
  echo "node binary not found: $NODE_BIN" >&2
  exit 1
fi

if command -v node >/dev/null 2>&1; then
  command -v node
  exit 0
fi

if command -v pnpm >/dev/null 2>&1; then
  pnpm_path="$(command -v pnpm)"
  pnpm_dir="$(cd "$(dirname "$pnpm_path")" && pwd -P)"
  for candidate in \
    "$pnpm_dir/../node/bin/node" \
    "$pnpm_dir/node" \
    "$pnpm_dir/../bin/node"; do
    if [[ -x "$candidate" ]]; then
      cd "$(dirname "$candidate")"
      printf '%s/%s\n' "$(pwd -P)" "$(basename "$candidate")"
      exit 0
    fi
  done
fi

echo "node binary not found: set NODE_BIN or install Node 20+" >&2
exit 1
