# Add Solana LP operations skill with live Orca wallet discovery

## Summary

This adds `solana-liquidity-position-manager`, a Solana AI Kit skill for live read-only LP operations: Orca wallet + position NFT mint discovery, Position -> Whirlpool range-health review, deterministic operations memos, stale-data blockers, and human approval before any transaction planning.

The strongest proof path is judge-verifiable and read-only:

1. `getTokenAccountsByOwner` confirms the owner wallet holds the Orca position NFT mint.
2. A mint-filtered `getProgramAccounts` lookup resolves the Orca Position account with `dataSize: 216` and `position_mint` offset `40`.
3. `getAccountInfo` fetches the Position account.
4. The helper decodes the linked Whirlpool.
5. `getAccountInfo` fetches the Whirlpool.
6. The skill emits range health and an operations memo input, then stops before signing or transaction construction.

## Live Orca Proof

- Owner wallet: `2DUrmAiPUDTgabrrQQtdcsCRR3V78Au9kUyEqM4Xw5hE`
- Position mint: `8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo`
- Resolved Position account: `115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea`
- Linked Whirlpool: `Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A`
- Current tick observed in live smoke: `92524`
- Position range: `90966..92525`
- Distance to upper: `1` tick
- Safety: no private keys, no signing, no transaction submission

## Verification

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache \
  pnpm install --frozen-lockfile --store-dir .pnpm-store
pnpm run pre-submit
```

Optional live checks:

```bash
pnpm run demo:wallet:live
pnpm run demo:full
pnpm run demo:meteora-live
pnpm run orca:sdk-crosscheck
```

## What This Is Not

This is not a trading bot, not financial advice, and not an auto-rebalance executor. It is a production operations skill for safe AI-agent review workflows: freshness, provenance, missing-input blockers, runbooks, deterministic memos, and human approval.
