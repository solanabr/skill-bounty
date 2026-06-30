# Real Orca Account Proof

This proof uses saved public Solana mainnet RPC fixtures from a real Orca Whirlpools Position account and its linked Whirlpool account.

It is read-only. It does not use private keys, sign transactions, submit transactions, or build rebalance instructions.

## Accounts

| Item | Value |
| --- | --- |
| Position account | `115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea` |
| Linked Whirlpool account | `Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A` |
| Program | `whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc` |
| RPC method | `getAccountInfo` |
| Commitment | `finalized` |
| Position context slot | `429734230` |
| Whirlpool context slot | `429734263` |

Explorer links:

- Position account: https://explorer.solana.com/address/115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea?cluster=mainnet-beta
- Linked Whirlpool account: https://explorer.solana.com/address/Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A?cluster=mainnet-beta
- Orca Whirlpools program: https://explorer.solana.com/address/whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc?cluster=mainnet-beta

Fixtures:

- `skill/examples/fixtures/orca-mainnet-position-account.json`
- `skill/examples/fixtures/orca-mainnet-whirlpool-account.json`

## Manual Decoder Proof

Run:

```bash
python3 skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown
```

Expected key output:

```text
Position links to Whirlpool: True
Tick range: 90966 to 92525
Current pool tick: 92524
Range status: in_range
Distance to upper: 1 tick(s)
Monitoring urgency: high
Safety: read-only, no private keys, no signing, no transaction submission.
```

## Live Account Review

The saved proof is reproducible as a live read-only workflow when public RPC is available:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea \
  --format markdown
```

The helper fetches only the user-provided Position account and the decoded linked Whirlpool account with `getAccountInfo`. It redacts API-key endpoints and does not scan wallets, sign transactions, or build rebalance instructions.

Observed public-RPC smoke result on 2026-06-30:

```text
Endpoint: https://api.mainnet.solana.com
Account slots: position 429747787, pool 429747788
Position links to Whirlpool: True
Tick range: 90966 to 92525
Current pool tick: 92524
Distance to upper: 1 tick(s)
Monitoring urgency: high
Safety: read-only, no private keys, no signing, no transaction submission.
```

## CI-Enforced Official SDK Cross-Check

The repo also includes an SDK cross-check using Orca's generated TypeScript client:

- `@orca-so/whirlpools-client@7.0.0`
- `@solana/kit@5.5.1`

Install project-local dependencies:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache pnpm install --store-dir .pnpm-store
```

Run:

```bash
pnpm run orca:sdk-crosscheck
```

In GitHub Actions, `.github/workflows/quality-gate.yml` installs these dependencies and runs both `pnpm run orca:sdk-crosscheck` and `ORCA_SDK_CROSSCHECK_REQUIRED=1 bash validation/quality-gate.sh`. Local no-install validation still works, but CI treats the SDK proof as required.

Observed key output:

```text
"proof_type": "orca_official_sdk_crosscheck"
"position_links_to_whirlpool": true
"tick_current_index": 92524
"tick_lower_index": 90966
"tick_upper_index": 92525
"range_status": "in_range"
"distance_to_upper_ticks": 1
"position_liquidity": "269542103700533557"
"pool_liquidity": "269542103700533557"
```

## Why This Matters

This is not a synthetic scenario. It proves the skill can take real saved Orca account data, decode the Position account, decode the linked Whirlpool account, verify the account relationship, and produce the exact operational signal this submission is built around: a live-style concentrated-liquidity position that is still in range but one tick from the upper boundary.

Compared with execution-heavy position-manager submissions, this package still stays intentionally read-only. The value is safe AI-agent review workflow: freshness, linked-account validation, range-health memo, stale-data blocking, and human approval before any execution.
