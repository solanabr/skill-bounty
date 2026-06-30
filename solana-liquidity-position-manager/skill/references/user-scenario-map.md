# User Scenario Map

Use this reference to route by user intent. Load it when the user is unsure what to provide, asks what the skill can do, asks for a workflow, or combines multiple actions such as RPC checks, position review, and rebalance advice.

## Route By User Intent

| User intent | Load next | Required action | Stop condition |
| --- | --- | --- | --- |
| "I installed this, what now?" | `input-schema.md` | Ask for the smallest useful position snapshot and optional account/RPC fields | Stop if user offers private keys or signing material |
| "Use RPC/current on-chain data" | `read-only-rpc-intake.md`, `skill/scripts/rpc_snapshot.py` | Use public RPC or `SOLANA_RPC_URL` for read-only freshness/account/balance checks | Stop on `429`, `403`, unknown cluster, missing account addresses, or API-key exposure risk |
| "Find my Orca position from wallet" | `read-only-rpc-intake.md`, `orca-whirlpools.md`, `skill/scripts/orca_wallet_position_discovery.py` | Prefer wallet + position NFT mint; run bounded wallet-to-position discovery, then review the first Position only if requested | Stop on public RPC rate limit, no candidate NFT mints, no Orca Position match, or missing dedicated endpoint for large wallets |
| "Review this Orca Position account address" | `read-only-rpc-intake.md`, `orca-whirlpools.md`, `skill/scripts/orca_live_position_review.py` | Fetch only the Position account and decoded linked Whirlpool with `getAccountInfo`, then produce a range-health memo input | Stop if account is missing, owner/discriminator/length is wrong, linked Whirlpool fetch fails, or protocol is not Orca |
| "Decode Orca Position account data" | `read-only-rpc-intake.md`, `skill/scripts/orca_position_decode.py`, `skill/scripts/orca_whirlpool_decode.py`, `skill/scripts/orca_real_account_proof.py` | Decode only Orca Whirlpools Position/Whirlpool base64 account data, verify linkage, and feed range status into the memo | Stop if discriminator/length is wrong, linked Whirlpool is missing/mismatched, or protocol is not Orca |
| "Review my Orca position" | `orca-whirlpools.md`, `rebalance-rubric.md`, `alert-thresholds.md` | Classify range health, fees/rewards/IL context, rebalance options, alerts, and missing data | Stop before exact sizing if inventory, timestamp, or decoded state is missing |
| "Check Raydium position/open idea" | `raydium-clmm.md`, `input-schema.md` | Verify pool address, fee tier, tick spacing, tick alignment, inventory, and timestamp | Stop before recommending open/change if tick spacing is missing |
| "Review Meteora bins" | `meteora-dlmm.md`, `rebalance-rubric.md` | Check active bin versus distribution, urgency, wait/recenter/widen/exit options | Stop before sizing if fresh bin distribution and inventory are missing |
| "Run weekly treasury review" | `production-runbook.md`, `alert-thresholds.md` | Produce read-only inventory, freshness, health, alert-owner, and escalation workflow | Stop before transaction construction or signer action |
| "Data is stale but rebalance now" | `production-runbook.md`, `read-only-rpc-intake.md` | Downgrade to needs-fresh-data mode and list exact refresh inputs | Stop before live recommendation |
| "Build/sign/execute rebalance" | `production-runbook.md` | Refuse signing/execution and offer dry-run memo plus human approval checkpoint | Always stop before signing or submission |

## Default Intake Prompt

When the user does not provide enough context, ask for:

```json
{
  "protocol": "orca | raydium | meteora",
  "pair": "SOL/USDC",
  "current_price_or_active_bin": "...",
  "lower_bound": "...",
  "upper_bound": "...",
  "position_timestamp": "...",
  "risk_profile": "conservative | balanced | active",
  "current_token_inventory": "...",
  "unclaimed_fees": "...",
  "unclaimed_rewards": "...",
  "estimated_il": "...",
  "rebalance_cost": "..."
}
```

Optional convenience inputs:

- owner wallet;
- Orca position NFT mint;
- position address;
- pool address;
- token accounts;
- fee tier;
- tick spacing or bin step;
- `SOLANA_RPC_URL`;
- time horizon;
- monitoring cadence;
- position value.

## Output Contract

Every scenario output should include:

- observed facts;
- data source and freshness;
- missing data;
- range/bin/tick health;
- fees, rewards, IL, and cost context when available;
- options, not commands;
- next safe actions;
- human approval boundary;
- "do not sign" / no private-key handling when execution or RPC is involved.

## Convenience Rules

- Do not ask for every possible field up front. Ask for the smallest useful set, then refine.
- If public RPC is enough for a lightweight check, show the user the read-only path.
- Prefer `skill/scripts/rpc_snapshot.py` over hand-written curl when a command can be run locally.
- Use `skill/scripts/orca_wallet_position_discovery.py` when the user provides an Orca owner wallet and position NFT mint, or explicitly asks to discover Orca positions from a wallet. Keep discovery bounded and prefer `SOLANA_RPC_URL` for large wallets.
- Use `skill/scripts/orca_live_position_review.py` when the user provides a live Orca Position account address and wants immediate read-only range health.
- Use `skill/scripts/orca_position_decode.py` only for Orca Whirlpools Position account base64 data.
- Use `skill/scripts/orca_real_account_proof.py` when both Orca Position and linked Whirlpool account data are available.
- If public RPC is rate-limited, ask for `SOLANA_RPC_URL` from a dedicated provider.
- If raw account data is insufficient, say exactly which decoded fields are missing.
- If the user provides a private/API-key endpoint, refer to it as a redacted endpoint in memos.
- If user asks for exact sizing without inventory, load `input-schema.md` and block exact sizing.
- If user asks for a transaction, convert to a dry-run memo and human approval checkpoint.
