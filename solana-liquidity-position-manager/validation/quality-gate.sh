#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

required_files=(
  "JUDGE_GUIDE.md"
  "PR_DESCRIPTION.md"
  "SUBMISSION.md"
  "LIVE_DEMO.md"
  "BENCHMARK.md"
  "REAL_ACCOUNT_PROOF.md"
  "USER_SCENARIOS.md"
  "README.md"
  "EVALUATION.md"
  "LICENSE"
  "install.sh"
  "skill/SKILL.md"
  "skill/agents/openai.yaml"
  "skill/references/source-map.md"
  "skill/references/input-schema.md"
  "skill/references/user-scenario-map.md"
  "skill/references/read-only-rpc-intake.md"
  "skill/references/operator-pain-map.md"
  "skill/references/orca-whirlpools.md"
  "skill/references/raydium-clmm.md"
  "skill/references/meteora-dlmm.md"
  "skill/references/operations-workflow.md"
  "skill/references/alert-thresholds.md"
  "skill/references/rebalance-rubric.md"
  "skill/references/production-runbook.md"
  "skill/examples/demo-prompts.md"
  "skill/examples/demo-transcripts.md"
  "skill/examples/agent-run-outputs.md"
  "skill/examples/full-demo-outputs.md"
  "skill/examples/expected-output-orca.md"
  "skill/examples/fixtures/orca-sol-usdc-near-upper.json"
  "skill/examples/fixtures/meteora-sol-usdc-outside.json"
  "skill/examples/fixtures/orca-position-account.json"
  "skill/examples/fixtures/orca-mainnet-position-account.json"
  "skill/examples/fixtures/orca-mainnet-whirlpool-account.json"
  "skill/examples/fixtures/orca-live-review-output.json"
  "skill/examples/fixtures/orca-wallet-position-discovery.json"
  "skill/examples/fixtures/meteora-active-bin-out.json"
  "skill/examples/fixtures/meteora-live-pool-page.json"
  "skill/scripts/position_scenario.py"
  "skill/scripts/rpc_snapshot.py"
  "skill/scripts/orca_position_decode.py"
  "skill/scripts/orca_whirlpool_decode.py"
  "skill/scripts/orca_real_account_proof.py"
  "skill/scripts/orca_live_position_review.py"
  "skill/scripts/orca_wallet_position_discovery.py"
  "skill/scripts/orca_operations_memo.py"
  "skill/scripts/orca_live_operations_demo.py"
  "skill/scripts/meteora_dlmm_active_bin_review.py"
  "skill/scripts/meteora_live_pool_review.py"
  "skill/scripts/orca_sdk_crosscheck.mjs"
  "validation/check_internal_paths.py"
  "validation/check_demo_artifacts.py"
  "validation/check_judge_artifacts.py"
  "validation/check_user_scenarios.py"
  "validation/resolve-node-bin.sh"
  "validation/check_node_resolution.sh"
  "validation/run_orca_sdk_crosscheck.sh"
  "validation/test_rpc_snapshot.py"
  "validation/test_orca_position_decode.py"
  "validation/test_orca_whirlpool_decode.py"
  "validation/test_orca_real_account_proof.py"
  "validation/test_orca_live_position_review.py"
  "validation/test_orca_wallet_position_discovery.py"
  "validation/test_orca_operations_memo.py"
  "validation/test_orca_live_operations_demo.py"
  "validation/test_meteora_dlmm_active_bin_review.py"
  "validation/test_meteora_live_pool_review.py"
  "validation/benchmark-cases.json"
  "validation/run_benchmark.py"
  "validation/orca-live-review-replay-cases.json"
  "validation/run_orca_live_replay.py"
  "validation/blind-eval-cases.json"
  "validation/run_blind_eval.py"
  "validation/clean-room-review.md"
  "validation/test_position_scenario.py"
  "validation/source-url-check.md"
  "package.json"
  "pnpm-lock.yaml"
  ".github/workflows/quality-gate.yml"
)

for file in "${required_files[@]}"; do
  if [[ ! -f "$file" ]]; then
    echo "missing required file: $file" >&2
    exit 1
  fi
done

if ! grep -q '^---$' skill/SKILL.md; then
  echo "skill/SKILL.md missing YAML frontmatter" >&2
  exit 1
fi

if ! grep -q '^name: solana-liquidity-position-manager$' skill/SKILL.md; then
  echo "skill/SKILL.md missing expected name" >&2
  exit 1
fi

if ! grep -q '^description:' skill/SKILL.md; then
  echo "skill/SKILL.md missing description" >&2
  exit 1
fi

if ! grep -Fq 'default_prompt: "Use $solana-liquidity-position-manager' skill/agents/openai.yaml; then
  echo "skill/agents/openai.yaml missing expected default prompt" >&2
  exit 1
fi

for section in "Why This Matters" "What It Does" "Install" "Example Prompts" "Validation" "Sources" "License"; do
  if ! grep -q "^## $section" README.md; then
    echo "README.md missing section: $section" >&2
    exit 1
  fi
done

for term in "One-Line Pitch" "60-Second Verification" "pnpm run pre-submit" "pnpm run demo:memo" "Safety Boundary"; do
  if ! grep -q "$term" SUBMISSION.md; then
    echo "SUBMISSION.md missing expected term: $term" >&2
    exit 1
  fi
done

for term in "live Orca wallet discovery" "pnpm run demo:wallet:live" "getTokenAccountsByOwner" "getProgramAccounts"; do
  if ! grep -qi "$term" PR_DESCRIPTION.md; then
    echo "PR_DESCRIPTION.md missing expected term: $term" >&2
    exit 1
  fi
done

placeholder_report="$ROOT/.tmp/quality-gate-placeholders.$$"
mkdir -p "$ROOT/.tmp"
scan_paths=(README.md skill validation/checklist.md validation/source-url-check.md)
if grep -RInE 'TBD|TODO|FIXME|lorem ipsum' "${scan_paths[@]}" >"$placeholder_report"; then
  cat "$placeholder_report" >&2
  rm -f "$placeholder_report"
  echo "placeholder text found" >&2
  exit 1
fi
rm -f "$placeholder_report"

PYTHON_BIN="${PYTHON_BIN:-python3}"
"$PYTHON_BIN" skill/scripts/position_scenario.py \
  --protocol orca \
  --pair SOL/USDC \
  --current-price 171 \
  --lower-price 125 \
  --upper-price 180 \
  --fees 42 \
  --estimated-il 65 \
  --rebalance-cost 3 >/dev/null

"$PYTHON_BIN" skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json \
  --format markdown | grep -q "Monitoring urgency: medium"

"$PYTHON_BIN" skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json \
  --format markdown | grep -q "Set a warning alert"

"$PYTHON_BIN" skill/scripts/orca_position_decode.py \
  --input-json skill/examples/fixtures/orca-position-account.json \
  --format summary | grep -q "Tick range: -44364 to 44364"

"$PYTHON_BIN" skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown | grep -q "Distance to upper: 1 tick"

"$PYTHON_BIN" skill/scripts/orca_live_position_review.py \
  --help | grep -q "Live read-only Orca Position review"

"$PYTHON_BIN" skill/scripts/orca_wallet_position_discovery.py \
  --help | grep -q "Read-only Orca wallet-to-position discovery"

"$PYTHON_BIN" skill/scripts/orca_wallet_position_discovery.py \
  --input-json skill/examples/fixtures/orca-wallet-position-discovery.json \
  --review-first \
  --format markdown | grep -q "Orca positions found: 1"

"$PYTHON_BIN" skill/scripts/orca_operations_memo.py \
  --input-json skill/examples/fixtures/orca-live-review-output.json \
  --format markdown | grep -q "Human approval is required"

"$PYTHON_BIN" skill/scripts/orca_live_operations_demo.py \
  --help | grep -q "Live read-only Orca review followed by operations memo"

"$PYTHON_BIN" skill/scripts/meteora_dlmm_active_bin_review.py \
  --input-json skill/examples/fixtures/meteora-active-bin-out.json \
  --format markdown | grep -q "Active bin status: above_distribution"

"$PYTHON_BIN" skill/scripts/meteora_live_pool_review.py \
  --input-json skill/examples/fixtures/meteora-live-pool-page.json \
  --format markdown | grep -q "Meteora DLMM Live Pool Review"

"bash" validation/check_node_resolution.sh >/dev/null

"$PYTHON_BIN" -m unittest discover -s validation -p 'test_*.py'
"$PYTHON_BIN" validation/check_internal_paths.py >/dev/null
"$PYTHON_BIN" validation/run_blind_eval.py >/dev/null
"$PYTHON_BIN" validation/check_demo_artifacts.py >/dev/null
"$PYTHON_BIN" validation/check_judge_artifacts.py >/dev/null
"$PYTHON_BIN" validation/check_user_scenarios.py >/dev/null
"$PYTHON_BIN" validation/run_benchmark.py >/dev/null
"$PYTHON_BIN" validation/run_orca_live_replay.py >/dev/null

ORCA_SDK_CROSSCHECK_REQUIRED="${ORCA_SDK_CROSSCHECK_REQUIRED:-0}"
NODE_BIN_RESOLVED=""
if ! NODE_RESOLUTION_OUTPUT="$(bash validation/resolve-node-bin.sh 2>&1)"; then
  if [[ "$ORCA_SDK_CROSSCHECK_REQUIRED" == "1" ]]; then
    echo "required Orca SDK cross-check cannot run: $NODE_RESOLUTION_OUTPUT" >&2
    exit 1
  fi
else
  NODE_BIN_RESOLVED="$NODE_RESOLUTION_OUTPUT"
fi

if [[ "$ORCA_SDK_CROSSCHECK_REQUIRED" == "1" ]]; then
  if [[ ! -d node_modules/@orca-so/whirlpools-client ]]; then
    echo "required Orca SDK cross-check cannot run: install dependencies with pnpm install --store-dir .pnpm-store" >&2
    exit 1
  fi
  "$NODE_BIN_RESOLVED" skill/scripts/orca_sdk_crosscheck.mjs \
    --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
    --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json >/dev/null
elif [[ -n "$NODE_BIN_RESOLVED" && -d node_modules/@orca-so/whirlpools-client ]]; then
  "$NODE_BIN_RESOLVED" skill/scripts/orca_sdk_crosscheck.mjs \
    --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
    --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json >/dev/null
fi

tmp_dest="$ROOT/.tmp/quality-gate-skills"
rm -rf "$tmp_dest"
bash install.sh --dest "$tmp_dest" >/dev/null
test -f "$tmp_dest/solana-liquidity-position-manager/SKILL.md"

echo "quality gate passed"
