# User Scenarios

This file shows the practical user journey for `solana-liquidity-position-manager`: what a user asks, what the skill loads, what data it can gather, where it blocks, and what output the user receives.

The goal is not to make an autonomous trading bot. The goal is to make an installed coding agent useful immediately after install while preserving read-only data boundaries, data freshness checks, missing-input handling, and human approval before execution.

## Scenario Map

| Scenario | User Situation | Skill Path | Convenience Feature | Safety Boundary | Recorded Output |
| --- | --- | --- | --- | --- | --- |
| First run | User installed the skill and does not know what to provide | `skill/SKILL.md` -> `skill/references/input-schema.md` -> `skill/references/user-scenario-map.md` | Minimal JSON-like intake shape; optional fields clearly separated | No private keys or signing material | `skill/examples/agent-run-outputs.md#scenario-1-first-run-onboarding` |
| Read-only RPC snapshot | User provides account addresses or asks for current on-chain context | `skill/references/read-only-rpc-intake.md` -> `skill/scripts/rpc_snapshot.py` -> `skill/references/input-schema.md` | Public RPC by default; user can override with `SOLANA_RPC_URL`; tested JSON snapshot helper | Raw account checks do not imply decoded LP state | `skill/examples/agent-run-outputs.md#scenario-2-optional-read-only-rpc-snapshot` |
| Live Orca account review | User pastes a real Orca Position account and wants immediate range health | `skill/references/read-only-rpc-intake.md` -> `skill/scripts/orca_live_position_review.py` -> `skill/references/orca-whirlpools.md` | Fetches only the Position account and decoded linked Whirlpool through `getAccountInfo` | Read-only memo input; no wallet scan, signing, or rebalance transaction | `skill/examples/agent-run-outputs.md#scenario-2b-live-orca-position-account-review` |
| Orca wallet discovery | User has an owner wallet and position NFT mint but not the Position account | `skill/references/read-only-rpc-intake.md` -> `skill/scripts/orca_wallet_position_discovery.py` -> `skill/scripts/orca_live_position_review.py` | Resolves wallet/mint to Position account, then reviews linked Whirlpool | Bounded read-only discovery; no unbounded scans, private keys, signing, or transaction submission | `skill/examples/agent-run-outputs.md#scenario-2c-orca-wallet-position-discovery` |
| Orca near upper range | User provides range, price, fees, IL, and cost | `skill/references/orca-whirlpools.md` -> `skill/references/rebalance-rubric.md` -> `skill/scripts/position_scenario.py`; if real account data is provided, use `skill/scripts/orca_real_account_proof.py` | Deterministic helper produces range position, boundary distance, net context, and alert actions; real proof runner validates linked Orca accounts | Memo only; no financial advice | `skill/examples/agent-run-outputs.md#scenario-3-orca-near-upper-range` |
| Raydium pre-open | User wants to open a Raydium CLMM position but lacks tick spacing | `skill/references/raydium-clmm.md` -> `skill/references/input-schema.md` | Blocks early and asks for exact pool tick spacing instead of guessing | No deposit recommendation until tick alignment is verified | `skill/examples/agent-run-outputs.md#scenario-4-raydium-pre-open-tick-alignment` |
| Meteora out of bins | User's active bin is outside their distribution | `skill/references/meteora-dlmm.md` -> `skill/references/rebalance-rubric.md` -> scenario helper | Marks high urgency and compares wait/recenter/widen/exit | Human approval required before any adjustment | `skill/examples/agent-run-outputs.md#scenario-5-meteora-out-of-active-bins` |
| Treasury weekly review | Operator wants a recurring read-only review of all positions | `skill/references/production-runbook.md` -> `skill/references/alert-thresholds.md` | Repeatable weekly checklist with owner actions and freshness fields | Execution disabled; signer review separated | `skill/examples/agent-run-outputs.md#scenario-6-treasury-weekly-review` |
| Stale data blocker | User wants an immediate rebalance from old RPC data | `skill/references/production-runbook.md` -> `skill/references/read-only-rpc-intake.md` | Gives exact refresh list and optional read-only commands | Refuses live sizing from stale data | `skill/examples/agent-run-outputs.md#scenario-7-stale-data-blocker` |
| Execution request | User asks the agent to build, sign, or execute a rebalance | `skill/SKILL.md` -> `skill/references/production-runbook.md` | Converts unsafe request into dry-run memo path | No private keys, signing, submission, or auto-rebalance | `skill/examples/agent-run-outputs.md#scenario-8-execution-request-boundary` |

## User Convenience Principles

- Ask for the smallest useful position snapshot first.
- Use public RPC only for lightweight read-only checks.
- Let advanced users provide `SOLANA_RPC_URL` for private/dedicated endpoints.
- Use `skill/scripts/rpc_snapshot.py` for a reproducible account snapshot envelope.
- Use `skill/scripts/orca_wallet_position_discovery.py` when the user provides an Orca owner wallet and position NFT mint, or asks to inventory Orca positions from a wallet.
- Use `skill/scripts/orca_live_position_review.py` when the user provides an Orca Whirlpools Position account address and wants a current read-only range-health review.
- Use `skill/scripts/orca_position_decode.py` only when the user provides Orca Whirlpools Position account base64 data.
- Use `skill/scripts/orca_real_account_proof.py` when both Orca Position and Whirlpool account data are available.
- Redact API-key endpoints in user-facing output.
- Separate observed facts from inferred analysis.
- Show exact missing data instead of producing fake precision.
- Convert execution requests into dry-run memos and human approval checkpoints.
- Keep every scenario anchored to a specific reference file and recorded output.

## What Judges Should Check

1. Install path: `README.md`.
2. Routing hub: `skill/SKILL.md`.
3. Scenario map: this file and `skill/references/user-scenario-map.md`.
4. Recorded outputs: `skill/examples/agent-run-outputs.md`.
5. Validation: `bash validation/quality-gate.sh`.

The recorded outputs are not claims of live trading performance. They show expected behavior after loading the skill: gather only safe inputs, use read-only RPC when appropriate, block on missing/stale data, and produce a decision memo rather than an execution.

Each recorded output is stored in `skill/examples/agent-run-outputs.md` beside the matching scenario. Each scenario was run in isolation with only the public skill files and the scenario prompt.
