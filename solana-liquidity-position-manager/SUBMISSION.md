# Submission Brief

## One-Line Pitch

`solana-liquidity-position-manager` is a Solana AI Kit skill for read-only production operations on open CLMM/DLMM liquidity positions: range health, stale-data blocking, missing-input blockers, rebalance memos, and human approval before any transaction planning.

## Why This Should Be Reviewed

This implements the bounty seed idea for a CLMM position manager, but it avoids the risky version of that idea. It is not an auto-trading bot and not a generic calculator. It gives an AI agent a practical operations workflow for Orca Whirlpools, Raydium CLMM, and Meteora DLMM positions.

The strongest proof path is Orca because it is executable and judge-verifiable:

1. Start from a wallet plus Orca position NFT mint, or paste a real Orca Position account directly.
2. Resolve the Position account with read-only `getTokenAccountsByOwner` and a mint-filtered `getProgramAccounts` lookup when starting from wallet/mint.
3. Fetch only that Position account through read-only `getAccountInfo`.
4. Decode the linked Whirlpool account.
5. Fetch only that Whirlpool account through read-only `getAccountInfo`.
6. Emit range health and then a deterministic operations memo.
7. Stop before signing, transaction construction, or financial advice.

## Live Evidence

Orca position-level proof:

- Position account: `115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea`
- Linked Whirlpool account: `Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A`
- Observed current tick: `92524`
- Position range: `90966..92525`
- `distance_to_upper_ticks`: `1`
- RPC methods used by the live helper: `getAccountInfo`, `getAccountInfo`
- Safety: read-only, no private keys, no signing, no transaction submission

Orca wallet-discovery proof:

- Deterministic command: `pnpm run demo:wallet`
- Live command: `pnpm run demo:wallet:live`
- Flow: `getTokenAccountsByOwner` -> mint-filtered `getProgramAccounts` -> Position account -> linked Whirlpool review
- Owner wallet: `2DUrmAiPUDTgabrrQQtdcsCRR3V78Au9kUyEqM4Xw5hE`
- Position mint filter: `8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo`
- Resolved Position account: `115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea`
- Live observed slots: position `429847523`, pool `429847525`
- Safety: bounded wallet discovery, read-only, no private keys, no signing, no transaction submission

Meteora pool-level proof:

- Pool: `5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6`
- Pair: `SOL-USDC`
- Source: `https://dlmm.datapi.meteora.ag/pools`
- Live proof level: pool context only, not user-position account decoding
- Position memo blocker: user position account or wallet is still required

## 60-Second Verification

Run the deterministic gate:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache \
  pnpm install --frozen-lockfile --store-dir .pnpm-store
pnpm run pre-submit
```

Run the live read-only demo:

```bash
pnpm run demo
```

Run the live review -> operations memo demo:

```bash
pnpm run demo:full
```

Run the deterministic wallet discovery -> review demo:

```bash
pnpm run demo:wallet
```

Run the live wallet discovery -> review demo:

```bash
pnpm run demo:wallet:live
```

Run the deterministic memo replay:

```bash
pnpm run demo:memo
```

Run the deterministic Meteora active-bin replay:

```bash
pnpm run demo:meteora
```

Run the live Meteora DLMM pool review:

```bash
pnpm run demo:meteora-live
```

Expected deterministic proof:

- unit tests pass;
- blind eval passes;
- quantified benchmark passes;
- strict Orca live-review replay passes;
- install smoke passes;
- memo output includes missing-input blockers, review options, read-only safety, and human approval.

## Judge Scorecard

| Dimension | Evidence |
| --- | --- |
| Usefulness | Open LP positions need recurring range, fee, IL, alert, and rebalance-review operations. |
| Novelty | Production LP operations workflow, not a trading bot, generic calculator, or pre-entry rug check. |
| AI Kit fit | Progressive `skill/SKILL.md`, references, examples, scripts, installer, validation, CI. |
| Proof | Orca wallet discovery, Orca position-level live review, saved real mainnet fixtures, official Orca SDK cross-check, Meteora pool-level live review, deterministic replay. |
| Safety | Read-only by default, stale-data blockers, missing-input blockers, human approval before transaction planning. |
| Installability | `pnpm run pre-submit`, install smoke, Node resolver, and project-local dependencies. |

## Proof Artifacts

- `JUDGE_GUIDE.md`: 60-second review path.
- `PR_DESCRIPTION.md`: ready-to-paste PR front door.
- `LIVE_DEMO.md`: paste-account-address live demo.
- `REAL_ACCOUNT_PROOF.md`: saved real Orca mainnet Position -> Whirlpool proof.
- `EVALUATION.md`: blind eval and deterministic replay details.
- `BENCHMARK.md`: baseline 5/76 vs skill 76/76 offline benchmark.
- `USER_SCENARIOS.md`: realistic user journeys and outputs.
- `skill/scripts/orca_live_position_review.py`: live read-only Position -> Whirlpool helper.
- `skill/scripts/orca_wallet_position_discovery.py`: wallet/mint -> Position account discovery helper.
- `skill/scripts/orca_operations_memo.py`: live-review output -> operations memo helper.
- `skill/scripts/orca_live_operations_demo.py`: one-command live review -> memo flow.
- `skill/scripts/meteora_dlmm_active_bin_review.py`: deterministic Meteora active-bin replay.
- `skill/scripts/meteora_live_pool_review.py`: live Meteora DLMM pool review through Meteora's public Data API.
- `.github/workflows/quality-gate.yml`: CI gate with official Orca SDK cross-check.

## Differentiation

Compared with broad position-manager submissions, this package optimizes for agent-safe operations and reproducible proof: freshness, account provenance, deterministic memos, stale-data blocking, missing-input blockers, and human approval.

Compared with LP pre-entry safety gates, this package starts after a position exists and focuses on operating the open position.

Compared with execution-heavy agent ops packages, this package deliberately stays read-only and position-specific.

## Safety Boundary

The skill never asks for private keys, never signs, never submits transactions, and never auto-rebalances. It produces evidence-backed memo inputs for a human-controlled LP operations process.
