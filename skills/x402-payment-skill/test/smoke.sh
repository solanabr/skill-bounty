#!/usr/bin/env bash
# Smoke test — runs the x402 lifecycle in dry_run (no infra, no funds) and asserts:
#   1. driver exits 0 and prints PASS
#   2. a proof bundle with a bundleHash is produced
#   3. a telemetry finish event is written
# Exit non-zero on any failure. Safe to run in CI.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TELEMETRY_FILE="$(mktemp -t x402_telemetry.XXXXXX)"
export X402_TELEMETRY_FILE="$TELEMETRY_FILE"

echo "smoke: dry_run lifecycle"
OUT="$(node "$ROOT/bin/x402-run.mjs")"
echo "$OUT"

echo "$OUT" | grep -q "PASS" || { echo "FAIL: no PASS marker"; exit 1; }
echo "$OUT" | grep -q '"bundleHash"' || { echo "FAIL: no proof bundle"; exit 1; }
echo "$OUT" | grep -q "simulated=true" || { echo "FAIL: dry_run must be simulated"; exit 1; }

grep -q '"event":"finish"' "$TELEMETRY_FILE" || { echo "FAIL: no telemetry finish event"; exit 1; }
grep -q '"status":"simulated"' "$TELEMETRY_FILE" || { echo "FAIL: telemetry status not simulated"; exit 1; }

echo "smoke: real mode with recipient but no approval must BLOCK on HITL gate"
set +e
X402_RECIPIENT_WALLET="SoLTestRecipient1111111111111111111111111" \
  node "$ROOT/bin/x402-run.mjs" --real >/dev/null 2>&1
CODE=$?
set -e
[ "$CODE" -eq 4 ] || { echo "FAIL: --real without approval should exit 4 (HITL), got $CODE"; exit 1; }

rm -f "$TELEMETRY_FILE"
echo "SMOKE PASS"
