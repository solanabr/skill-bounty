---
name: solana-liquidity-position-manager
description: Use when managing, reviewing, or designing Solana concentrated liquidity positions across Orca Whirlpools, Raydium CLMM, and Meteora DLMM. Helps agents assess range health, fees versus impermanent loss, rebalance choices, alert thresholds, and protocol-specific LP operations without giving financial advice.
---

# Solana Liquidity Position Manager

Use this skill for Solana LP position operations involving Orca Whirlpools, Raydium CLMM, or Meteora DLMM.

## Safety Boundary

This skill provides structured analysis, not financial advice. Do not promise yield, profit, optimal timing, or automated execution. Do not ask for private keys, seed phrases, or keypair files. Always state assumptions and separate observed facts from recommendations.

## Operating Procedure

1. Identify protocol and position type.
2. Gather required inputs:
   - token pair;
   - current price or active bin;
   - lower and upper range, ticks, or bins;
   - deposited amounts and current token balances;
   - unclaimed fees/rewards;
   - user risk preference and time horizon.
3. Load protocol reference:
   - User onboarding, "what should I provide?", workflow selection, or mixed intent: read `references/user-scenario-map.md`.
   - Missing inputs, data contract, or normalized object: read `references/input-schema.md`.
   - Problem framing or source-backed user pain: read `references/operator-pain-map.md`.
   - Current on-chain snapshot, user-provided RPC endpoint, public RPC check, account address, token account, or stale RPC question: read `references/read-only-rpc-intake.md`.
   - Orca: read `references/orca-whirlpools.md`.
   - Raydium: read `references/raydium-clmm.md`.
   - Meteora: read `references/meteora-dlmm.md`.
   - Cross-protocol or rebalance question: read `references/operations-workflow.md`.
   - Alert design: read `references/alert-thresholds.md`.
   - Rebalance recommendation: read `references/rebalance-rubric.md`.
   - Monitoring bot, treasury workflow, scheduled review, or production operations: read `references/production-runbook.md`.
4. Produce a decision memo:
   - current status;
   - in-range/out-of-range assessment;
   - RPC snapshot freshness and account/balance observations when read-only RPC was used;
   - fee and reward context;
   - IL and concentration risk;
   - rebalance options;
   - alert thresholds;
   - missing data;
   - next safe actions.
5. If the user asks for current data and provides addresses, use `references/read-only-rpc-intake.md` and prefer `scripts/rpc_snapshot.py` to gather a lightweight read-only snapshot through public RPC or the user's `SOLANA_RPC_URL`. Treat it as account/balance/freshness evidence, not full protocol decoding.
6. For Orca, choose the narrowest trusted intake path:
   - If the user provides a wallet and a position NFT mint, use `scripts/orca_wallet_position_discovery.py --wallet <OWNER_WALLET> --position-mint <POSITION_NFT_MINT> --review-first --format markdown`.
   - If the user provides only a wallet, use `scripts/orca_wallet_position_discovery.py` with bounded `--max-candidates` / `--max-positions`; prefer a dedicated `SOLANA_RPC_URL` over public RPC.
   - If the user provides an Orca Whirlpools Position account address, use `scripts/orca_live_position_review.py` to fetch the Position account, decode the linked Whirlpool, fetch the Whirlpool, and produce a range-health review.
   - If the user provides Orca Position base64 data or a JSON RPC account response, use `scripts/orca_position_decode.py` to decode the position account fields. If the linked Whirlpool account data is also available, use `scripts/orca_whirlpool_decode.py` and `scripts/orca_real_account_proof.py` to verify the account relationship and current tick/range status.
   - Do not use these decoders for Raydium or Meteora accounts.
7. If numeric scenario analysis is useful, run `scripts/position_scenario.py` with user-provided inputs and include the output as an estimate, not a guarantee. Use `--format markdown` when the output should feed directly into a memo.
8. For any execution request, produce a dry-run memo only. Require explicit human approval before execution.

## Output Format

Use this structure:

```markdown
## Position Summary
## Range Health
## Fees, Rewards, And IL Context
## Rebalance Options
## Alert Plan
## Assumptions And Missing Data
## Next Actions
```

## Examples

Read `examples/demo-prompts.md` for realistic prompts and expected workflows. Read `examples/demo-transcripts.md` when prompt-to-behavior examples are useful. Read `examples/agent-run-outputs.md` when recorded behavior examples are useful. Read `examples/expected-output-orca.md` when a concrete expected output shape is useful.

## Source Notes

Read `references/source-map.md` before making protocol-specific claims. Read `references/input-schema.md` before exact sizing or when the user omits inventory, fees, rewards, range bounds, active bin, current price, or timestamp. Read `references/read-only-rpc-intake.md` before using public RPC, private RPC, API-key endpoints, or `SOLANA_RPC_URL`. If the user needs decoded CLMM/DLMM position state, ask them to provide current protocol UI/SDK output or explicit inputs unless trusted decoding is available. Current trusted local decoding is limited to Orca wallet-to-position discovery plus Orca Whirlpools Position and Whirlpool account data via `scripts/orca_wallet_position_discovery.py`, `scripts/orca_live_position_review.py`, `scripts/orca_position_decode.py`, `scripts/orca_whirlpool_decode.py`, and `scripts/orca_real_account_proof.py`.
