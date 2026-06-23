# Oracle Safety Patterns

Six controls every price-consuming path must apply. Each section maps to a vector in
[attack-vectors.md](attack-vectors.md). Provider files and layer files reference these patterns;
they don't restate them.

---

## 1. Staleness gate

A pull oracle account is only as fresh as its last post. Use the getter that enforces a max age against
the `Clock` and propagate the error — never read the raw price field.

- Pyth: `get_price_no_older_than(&clock, maximum_age, &feed_id)` — returns `Err` if older than `maximum_age` (seconds). Never `get_price_unchecked` in a production path.
- Switchboard (`PullFeedAccountData`): `get_value(clock_slot, max_staleness, min_samples, only_positive)` — bounds staleness in **slots**; or `value(clock_slot)` which uses the feed's own `max_staleness`.
- Switchboard (`QuoteVerifier`): `.max_age(slots)` in the builder; verification fails if exceeded.

**Threshold:** integrator-chosen. Pick the smallest value your posting cadence supports; a `maximum_age`
so large it never triggers is the same as no check.

```rust
let price = price_update.get_price_no_older_than(&clock, MAX_AGE_SECONDS, &feed_id)?;
```

## 2. Confidence gate + conservative valuation

Pyth's `conf` is roughly one standard deviation. Switchboard exposes spread via `std_dev`/`range`
across oracle samples.

**Two rules from Pyth's official best practices:**

1. Pause when `conf / price` exceeds a threshold (wide spread = oracle is uncertain).
2. Never use the raw mid price for solvency:
   - Collateral (held): value at `price − conf` (lower bound).
   - Debt (owed): value at `price + conf` (upper bound).

```rust
let conf_ratio_bps = (price.conf as u128 * 10_000) / (price.price as u128);
require!(conf_ratio_bps <= MAX_CONF_RATIO_BPS, OracleError::ConfidenceTooWide);

let collateral_unit_value = price.price.checked_sub(price.conf as i64)?;
let debt_unit_value       = price.price.checked_add(price.conf as i64)?;
```

Switchboard analogue: gate on `feed.std_dev()` / `feed.range()` relative to `feed.mean()`, and require a
minimum sample count (`min_samples`) so a single oracle can't move the median.

## 3. Exponent / decimal scaling

Three number systems that must reconcile:

- **Pyth**: integer `price: i64` + `exponent: i32` (usually negative, e.g. `-8`). Real value = `price * 10^exponent`.
- **Switchboard**: a `Decimal` (fixed-point, `PRECISION`-scaled), *not* an int+expo. Convert deliberately.
- **SPL tokens**: each mint has its own `decimals`.

**Rules:**
- Checked / fixed-point math only. No `as f64`.
- Normalize to one internal representation at the boundary.
- Comment units at every conversion (e.g. `// 1e-8 USD per token-base-unit`).
- Handle positive and negative Pyth exponents explicitly.

## 4. Manipulation resistance

A spot price can be moved within a single transaction via flash loan.

**Rules:**
- For liquidation and settlement, use a time-averaged price (Pyth EMA or a TWAP) or require multi-block confirmation.
- Don't act on a price in the same slot it was posted — an attacker can post a manipulated update and consume it atomically.
- Cap the maximum move per update: if a new price differs by more than X%, pause.

> Pyth v2.0.0 note: `PriceUpdateV2` has no `get_ema_price_no_older_than` — only the three `get_price*`
> getters. EMA fields exist in `price_message` but are unchecked; validate `publish_time` manually if you
> use them. See [resources.md](resources.md) for the current API.

## 5. Multi-source aggregation

One oracle is a single point of failure.

**Rules:**
- Cross-check Pyth and Switchboard; reject if they diverge beyond a bound (a feed that individually passes its gates can still be wrong).
- Add hard sanity bounds (absolute min/max) as a last backstop.
- Within Switchboard, require a minimum quorum (`min_samples`) and gate on `std_dev`.

## 6. Fallback behavior

When the primary feed is stale, too wide, unavailable, or diverging:

- Fail-closed by default: pause the price-dependent action.
- A fallback feed is only valid if it passes the same gates (1–3).
- Never reuse a last-known price for a solvency decision.
- Emit an event/log when pausing so operators can react.

## Checklist

```
[ ] Staleness  — getter enforces maximum_age / max_staleness; raw price field never read
[ ] Confidence — conf/price (or std_dev) gated; assets valued at lower bound, debt at upper bound
[ ] Exponent   — checked/fixed-point scaling; oracle expo reconciled with token decimals; units commented
[ ] Identity   — account owner verified; feed_id / feed pubkey matches the intended asset
[ ] Manipulation — EMA/TWAP or multi-block for settlement; no same-slot action; max-move circuit breaker
[ ] Fallback   — fail-closed defined; no last-known-value reuse; pause is observable
```

See [attack-vectors.md](attack-vectors.md) for the exploit each control defends against, and
[onchain-rust.md](onchain-rust.md) / [client-integration.md](client-integration.md) for where to apply them.
