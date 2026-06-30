# Live Demo

This demo shows two install-to-use paths:

1. wallet + Orca position NFT mint -> resolve Position account -> review;
2. paste a real Orca Whirlpools Position account -> fetch current public account data -> decode the linked Whirlpool -> review.

No private keys, unbounded wallet scans, signing, transaction simulation, or transaction submission are used.

## Wallet Discovery Command

```bash
pnpm run demo:wallet
```

This deterministic replay wraps `skill/scripts/orca_wallet_position_discovery.py` and proves the agent-facing flow without depending on public RPC rate limits.

Live public-RPC version:

```bash
pnpm run demo:wallet:live
```

The helper uses only read-only methods:

1. `getTokenAccountsByOwner` for the user-provided wallet and position mint.
2. `getProgramAccounts` with `dataSize: 216` and `memcmp offset: 40` for the position mint.
3. `getAccountInfo` for the resolved Position account when `--review-first` is enabled.
4. `getAccountInfo` for the decoded linked Whirlpool account.

Observed deterministic output:

```text
## Orca Wallet Position Discovery
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Owner wallet: ReplayWallet111111111111111111111111111111
- Position mint filter: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
- Candidate NFT mints checked: 1
- Orca positions found: 1
- Position 1: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
  - Position mint: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
  - Linked Whirlpool: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
  - Tick range: 90966 to 92525
- Safety: read-only, bounded wallet discovery, no signing, no transaction submission.
```

Observed live output on 2026-06-30:

```text
## Orca Wallet Position Discovery
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Owner wallet: 2DUrmAiPUDTgabrrQQtdcsCRR3V78Au9kUyEqM4Xw5hE
- Position mint filter: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
- Candidate NFT mints checked: 1
- Orca positions found: 1
- Position 1: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
  - Position mint: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
  - Linked Whirlpool: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
  - Tick range: 90966 to 92525
- Safety: read-only, bounded wallet discovery, no signing, no transaction submission.

## Live Orca Position Review
- Account slots: position 429847523, pool 429847525
- Position links to Whirlpool: True
- Current pool tick: 92524
- Range status: in_range
- Distance to upper: 1 tick(s)
- Monitoring urgency: high
- Safety: read-only, no private keys, no signing, no transaction submission.
```

## Live Position Command

```bash
pnpm run demo
```

This wraps `skill/scripts/orca_live_position_review.py`.

The helper uses only two Solana JSON-RPC calls:

1. `getAccountInfo` for the user-provided Position account.
2. `getAccountInfo` for the decoded linked Whirlpool account.

## Observed Output

Observed on 2026-06-30 through public mainnet RPC:

```text
## Live Orca Position Review
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Position account: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
- Linked Whirlpool account: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
- Account slots: position 429748230, pool 429748231
- Position links to Whirlpool: True
- Tick range: 90966 to 92525
- Current pool tick: 92524
- Range status: in_range
- Distance to upper: 1 tick(s)
- Monitoring urgency: high
- Recommended use: feed this into the LP operations memo before any rebalance decision.
- Safety: read-only, no private keys, no signing, no transaction submission.
```

## Why This Matters

These are the practical user flows the skill optimizes for. A user can start from wallet context and a position NFT mint, or provide a real Orca Position account address directly. They do not need to collect raw base64 account data manually or give the agent private keys.

The output is intentionally not an execution recommendation. It is an evidence-backed memo input that still requires inventory, fee/reward context, rebalance cost/slippage assumptions, and explicit human approval before any transaction planning.

## Memo Replay

The deterministic memo replay shows how the live-review output becomes a full operations memo:

```bash
pnpm run demo:memo
```

It verifies range health, missing inventory/fee/reward blockers, hold/harvest/widen/recenter options, read-only safety, and human approval before any transaction planning.

For a one-command live review followed by a memo, run:

```bash
pnpm run demo:full
```
