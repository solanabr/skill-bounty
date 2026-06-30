# Judge Guide

This submission is a Solana AI Kit skill for operating concentrated liquidity positions across Orca Whirlpools, Raydium CLMM, and Meteora DLMM.

## 60-Second Review Path

1. Read this file.
2. Open `SUBMISSION.md` to see the one-page judge-facing brief.
3. Open `PR_DESCRIPTION.md` to see the PR front door.
4. Open `skill/SKILL.md` to see the progressive skill entrypoint.
5. Open `LIVE_DEMO.md` to see wallet/mint discovery and paste-account-address -> live read-only Orca review.
6. Open `REAL_ACCOUNT_PROOF.md` to see the real Orca mainnet account proof.
7. Open `USER_SCENARIOS.md` to see the end-to-end user journeys.
8. Open `skill/examples/agent-run-outputs.md` to see recorded behavior examples for those journeys.
9. Open `BENCHMARK.md` to see baseline-vs-skill quantified proof.
10. Run `bash validation/quality-gate.sh`.
11. In CI, confirm the required Orca SDK cross-check step also passes.

Expected result:

```text
quality gate passed
```

## What It Is

`solana-liquidity-position-manager` is a production-oriented LP operations runbook skill. It helps an AI agent produce structured decision memos for concentrated liquidity positions:

- range health;
- optional read-only RPC freshness/account/balance snapshots;
- bounded Orca wallet-to-position discovery;
- Orca Whirlpools Position and Whirlpool account decoding;
- real saved mainnet Orca account proof with linked-account validation;
- fee, reward, and impermanent-loss context;
- rebalance options;
- alert thresholds;
- stale-data handling;
- missing-input handling;
- human approval before execution.

## What It Is Not

This is not a trading bot and not an auto-rebalance executor.

The skill does not:

- ask for private keys, seed phrases, or keypair files;
- sign or submit transactions;
- promise yield, profit, or optimal timing;
- infer live protocol state from stale data;
- provide financial advice.

## Why It Fits The Bounty

The bounty seed ideas include a CLMM position manager for Orca Whirlpools, Raydium CLMM, and Meteora DLMM. This package implements that direction as an AI Kit skill rather than a standalone trading app:

- `skill/SKILL.md` is a concise routing hub.
- `skill/references/` provides progressive protocol and operations context.
- `USER_SCENARIOS.md` maps user journeys from onboarding to failure recovery.
- `skill/references/user-scenario-map.md` routes mixed user intent to the right references.
- `skill/examples/` provides prompts, transcripts, fixtures, and full demo outputs.
- `skill/examples/agent-run-outputs.md` provides recorded behavior examples for realistic use cases.
- `skill/references/read-only-rpc-intake.md` explains safe public/private RPC intake.
- `skill/scripts/position_scenario.py` provides deterministic scenario calculations from user-provided inputs.
- `skill/scripts/rpc_snapshot.py` provides a tested read-only JSON-RPC snapshot helper.
- `skill/scripts/orca_position_decode.py` validates and decodes Orca Whirlpools Position account fields from base64 data.
- `skill/scripts/orca_whirlpool_decode.py` validates and decodes Orca Whirlpool account fields from base64 data.
- `skill/scripts/orca_real_account_proof.py` proves a real saved mainnet Position account links to its Whirlpool and is one tick from its upper range boundary.
- `skill/scripts/orca_wallet_position_discovery.py` maps wallet + position NFT mint to the Orca Position account with `getTokenAccountsByOwner` and a mint-filtered `getProgramAccounts` lookup, then can hand off to the same review path.
- `skill/scripts/orca_live_position_review.py` turns a real Orca Position account address into a live read-only Position -> Whirlpool range-health review through two `getAccountInfo` calls.
- `skill/scripts/orca_operations_memo.py` turns the live-review output into a deterministic operations memo with missing-input blockers, review options, read-only safety, and human approval.
- `skill/scripts/orca_live_operations_demo.py` composes the live review and memo into one live judge command.
- `skill/scripts/meteora_dlmm_active_bin_review.py` provides a deterministic Meteora DLMM active-bin replay for out-of-distribution recovery behavior.
- `skill/scripts/meteora_live_pool_review.py` provides a live read-only Meteora DLMM pool review through Meteora's public Data API.
- `skill/scripts/orca_sdk_crosscheck.mjs` cross-checks the same fixtures with Orca's official generated TypeScript client.
- `.github/workflows/quality-gate.yml` installs project-local Node dependencies and makes that SDK cross-check a required CI step.
- `validation/quality-gate.sh` checks the package without network access after dependencies are installed; RPC intake remains optional and user/endpoint-driven.

## Differentiation

The strongest position-manager submissions can be broad and execution-oriented. This submission intentionally takes a narrower operations lane:

- dependency-free deterministic helper;
- optional read-only public/private RPC intake;
- tested RPC snapshot, Orca wallet discovery, Orca Position decode, Orca Whirlpool decode, real-account proof, and live Position-account review helpers;
- CI-enforced official Orca SDK cross-check;
- user scenario map with recorded behavior examples;
- source-backed production runbook;
- stale-data and missing-input blockers;
- alert ownership and alert-fatigue handling;
- full demo outputs for realistic agent behavior;
- explicit human approval boundary.

The goal is safer, faster-to-review agent behavior, not maximum protocol execution breadth.

Compared with pre-entry LP safety-gate submissions, this skill focuses on already-open position operations: decoded range state, near-boundary monitoring, stale-data blocking, review memos, and human-approved rebalance planning.

Compared with broader execution-manager submissions, this package differentiates on real Orca account provenance, official SDK cross-check proof, and a read-only agent-safety boundary rather than transaction execution breadth.

Proof levels are intentionally explicit:

- Orca has position-level proof: wallet/mint discovery resolves a Position account, a real Position account links to a decoded Whirlpool account, then produces a live operations memo.
- Meteora has pool-level live proof: the helper fetches current pool context from Meteora's public Data API and blocks before user-position memos until a wallet or position account is provided.

## Proof Map

| Claim | File |
| --- | --- |
| AI Kit skill entrypoint | `skill/SKILL.md` |
| PR front door | `PR_DESCRIPTION.md` |
| Live paste-account demo | `LIVE_DEMO.md`, `skill/scripts/orca_live_position_review.py` |
| User journey map | `USER_SCENARIOS.md`, `skill/references/user-scenario-map.md` |
| Protocol coverage | `skill/references/orca-whirlpools.md`, `skill/references/raydium-clmm.md`, `skill/references/meteora-dlmm.md` |
| Input contract | `skill/references/input-schema.md` |
| Read-only RPC intake | `skill/references/read-only-rpc-intake.md` |
| Tested RPC snapshot helper | `skill/scripts/rpc_snapshot.py`, `validation/test_rpc_snapshot.py` |
| Orca wallet-to-position discovery | `skill/scripts/orca_wallet_position_discovery.py`, `skill/examples/fixtures/orca-wallet-position-discovery.json`, `validation/test_orca_wallet_position_discovery.py` |
| Orca Position account decoder | `skill/scripts/orca_position_decode.py`, `skill/examples/fixtures/orca-position-account.json`, `validation/test_orca_position_decode.py` |
| Real Orca mainnet account proof | `REAL_ACCOUNT_PROOF.md`, `skill/scripts/orca_real_account_proof.py`, `skill/examples/fixtures/orca-mainnet-position-account.json`, `skill/examples/fixtures/orca-mainnet-whirlpool-account.json`, `validation/test_orca_real_account_proof.py` |
| Live Orca Position account review | `skill/scripts/orca_live_position_review.py`, `validation/test_orca_live_position_review.py` |
| End-to-end operations memo replay | `skill/scripts/orca_operations_memo.py`, `skill/examples/fixtures/orca-live-review-output.json`, `validation/test_orca_operations_memo.py` |
| Live review -> memo command | `skill/scripts/orca_live_operations_demo.py`, `validation/test_orca_live_operations_demo.py` |
| Meteora DLMM active-bin replay | `skill/scripts/meteora_dlmm_active_bin_review.py`, `skill/examples/fixtures/meteora-active-bin-out.json`, `validation/test_meteora_dlmm_active_bin_review.py` |
| Live Meteora DLMM pool review | `skill/scripts/meteora_live_pool_review.py`, `skill/examples/fixtures/meteora-live-pool-page.json`, `validation/test_meteora_live_pool_review.py` |
| Orca Whirlpool account decoder | `skill/scripts/orca_whirlpool_decode.py`, `validation/test_orca_whirlpool_decode.py` |
| CI-enforced official Orca SDK cross-check | `package.json`, `.github/workflows/quality-gate.yml`, `skill/scripts/orca_sdk_crosscheck.mjs` |
| Production operations posture | `skill/references/production-runbook.md` |
| Prompt-to-behavior examples | `skill/examples/demo-transcripts.md` |
| Recorded behavior examples | `skill/examples/agent-run-outputs.md` |
| Full expected outputs | `skill/examples/full-demo-outputs.md` |
| Quantified benchmark | `BENCHMARK.md`, `validation/run_benchmark.py`, `validation/benchmark-cases.json` |
| Strict live-review replay | `validation/run_orca_live_replay.py`, `validation/orca-live-review-replay-cases.json` |
| Deterministic fixture checks | `validation/test_position_scenario.py` |
| Blind eval cases | `validation/blind-eval-cases.json` |
| One-command verification | `package.json`, `validation/quality-gate.sh` |

## Fast Commands

Run the full gate:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache \
  pnpm install --frozen-lockfile --store-dir .pnpm-store
pnpm run validate
```

Run eval and benchmark:

```bash
pnpm run eval
```

Run the live demo:

```bash
pnpm run demo
```

Run the deterministic memo replay:

```bash
pnpm run demo:memo
```

Run the live review -> memo command:

```bash
pnpm run demo:full
```

Run the deterministic wallet discovery -> live-review replay:

```bash
pnpm run demo:wallet
```

Run the live wallet discovery -> live-review command:

```bash
pnpm run demo:wallet:live
```

Run the Meteora active-bin replay:

```bash
pnpm run demo:meteora
```

Run the live Meteora pool review:

```bash
pnpm run demo:meteora-live
```

Run the install smoke:

```bash
pnpm run smoke
```

Run the full pre-submit check:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache \
  pnpm install --frozen-lockfile --store-dir .pnpm-store
pnpm run pre-submit
```

Run an example scenario helper:

```bash
python3 skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json \
  --format markdown
```

Run the Orca Position account decoder fixture:

```bash
python3 skill/scripts/orca_position_decode.py \
  --input-json skill/examples/fixtures/orca-position-account.json \
  --format summary
```

Run the real Orca account proof:

```bash
python3 skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown
```

Run a live read-only Orca Position review by account address:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea \
  --format markdown
```

Run deterministic Orca wallet discovery:

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --input-json skill/examples/fixtures/orca-wallet-position-discovery.json \
  --review-first \
  --format markdown
```

Run the official SDK cross-check locally with Node 20+ and project-local pnpm dependencies:

```bash
node --version
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache pnpm install --store-dir .pnpm-store
pnpm run orca:sdk-crosscheck
```

Run a narrow read-only RPC snapshot:

```bash
python3 skill/scripts/rpc_snapshot.py \
  --account <POSITION_OR_POOL_ACCOUNT>
```
