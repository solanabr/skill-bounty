#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

NODE_BIN_RESOLVED="$(bash validation/resolve-node-bin.sh)"
"$NODE_BIN_RESOLVED" skill/scripts/orca_sdk_crosscheck.mjs \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json
