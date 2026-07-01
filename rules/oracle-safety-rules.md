---
description: "Always-active code review rules for Pyth/Switchboard oracle reads"
globs: ["**/*.rs", "**/*.ts", "**/*.tsx"]
---

# Oracle Safety Rules

These rules apply whenever working on code that reads from Pyth or Switchboard feeds.

---

## Always

- Always use `get_price_no_older_than()` — never `get_price_unchecked` in production paths
- Always verify oracle account ownership before parsing account data
- Always apply asymmetric confidence bounds: `price - conf` for collateral, `price + conf` for debt
- Always use stricter staleness thresholds for liquidation paths (max 10s) than for standard ops (max 60s)
- Always store expected oracle pubkeys in config accounts and enforce with Anchor `has_one` constraints
- Always check `num_success` quorum on Switchboard feeds before trusting the result
- Always use `Clock::get()?.unix_timestamp` for on-chain time comparisons — never a passed-in timestamp

## Never

- Never use `get_price_unchecked` in any instruction that moves funds or triggers liquidations
- Never pass a raw `price.price` to USD value calculations without reconciling the exponent against token decimals
- Never accept oracle pubkeys as user-supplied instruction arguments without on-chain validation
- Never derive protocol-critical prices solely from on-chain AMM or order book state — always use Pyth or Switchboard
- Never apply the same `max_age` threshold to liquidation and non-liquidation operations
- Never proceed when cross-feed divergence exceeds your threshold — halt, don't choose

## For liquidation instructions specifically

- Confidence ratio must be ≤ 50 bps (0.5%) — reject if wider
- Staleness must be ≤ 10 seconds
- Price velocity check must run on every liquidation attempt
- If dual-oracle is implemented: reconciliation must pass before liquidation executes

## Code review checklist (for PRs touching oracle reads)

- [ ] `get_price_no_older_than` used (not unchecked variant)
- [ ] `max_age` is operation-specific, not global constant
- [ ] `conf` field is read and checked
- [ ] Exponent is reconciled with token decimals before USD conversion
- [ ] Oracle account ownership verified (or Anchor constraint present)
- [ ] Feed ID hardcoded or stored in config account (not user-supplied)
- [ ] Velocity check present on liquidation path
- [ ] Error types are specific (`StalePriceFeed`, `ConfidenceIntervalTooWide`, etc.) — not generic `InvalidArgument`
