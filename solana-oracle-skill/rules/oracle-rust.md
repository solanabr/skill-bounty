---
name: oracle-rust
description: Oracle-safety rules for on-chain Rust (Anchor/Pinocchio/native). Activates when reading Rust program code that touches a price oracle.
globs:
  - "programs/**/*.rs"
  - "src/**/*.rs"
---

# Oracle-safety rules — Rust programs

Applies to `programs/**/*.rs` and `src/**/*.rs`. Oracle-specific only; general Rust style comes from the
kit's `rust.md` / `anchor.md` / `pinocchio.md`.

1. **No unchecked reads.** Never call `get_price_unchecked` (Pyth) or read a raw price field outside
   tests. Use `get_price_no_older_than(&clock, max_age, &feed_id)` or
   `PullFeedAccountData::get_value(slot, max_staleness, min_samples, only_positive)`.
2. **Always pass a staleness bound** (`maximum_age` / `max_staleness` / `.max_age(..)`), sized to your
   posting cadence — not an effectively-infinite value.
3. **Confidence-gate before use.** Reject when `conf/price` (Pyth) or `std_dev`/`range` vs `mean`
   (Switchboard) exceeds the documented threshold. Value held assets at the lower bound, debt at the upper.
4. **Verify the source account.** Assert the account `owner` is the expected oracle program and the
   `feed_id` / `hex_id` matches the intended asset. In Pinocchio/native, do this **manually** (Anchor's
   typed account does it for you).
5. **Scale with checked / fixed-point math.** Never `as f64`. Reconcile the oracle exponent / `Decimal`
   with the SPL token `decimals`; comment the units at every conversion.
6. **Fail closed.** Map `GetPriceError` / `OnDemandError` to a program error and abort. Never `unwrap_or`
   a default, never reuse a last-known price.
7. **No same-slot value extraction.** For liquidation/settlement, require the update to be ≥1 slot old or
   use EMA/TWAP / multi-block confirmation.
