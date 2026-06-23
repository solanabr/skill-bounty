# Oracle attack vectors

Each vector maps to a control in [safety-patterns.md](safety-patterns.md).
Used by `/audit-oracle-usage` and `oracle-security-reviewer`.

## The vectors

| # | Attack | Mechanism | Defense (safety-patterns.md) |
|---|--------|-----------|------------------------------|
| 1 | **Stale-price selection** | Attacker benefits from an old price and simply doesn't refresh the feed, or selects a favorable old update, then trades against the protocol's outdated mark. | §1 Staleness gate — `get_price_no_older_than` / `max_staleness`; never `get_price_unchecked`. |
| 2 | **Flash-loan spot manipulation** | Borrow → move a thin spot market → read the manipulated spot price → extract value → repay, all in one tx. | §4 Manipulation resistance — EMA/TWAP or multi-block; **no same-slot action**; max-move circuit breaker. |
| 3 | **Same-block open/close** | Open and close a position against a price posted in the same slot, before anyone can react. | §4 — require the update to be ≥1 slot old for value-extracting actions. |
| 4 | **Single-source trust** | One feed is compromised, halted, or lagging; it passes its own checks but is simply wrong. | §5 Multi-source + divergence; §6 sanity bounds + fail-closed. |
| 5 | **Confidence-blind valuation** | During volatility/illiquidity the price is uncertain (wide `conf`); naive code uses the mid price and mis-collateralizes. | §2 Confidence gate + conservative valuation (lower bound for assets, upper for debt). |
| 6 | **Exponent / decimal confusion** | A missed `10^n` between oracle exponent, `Decimal` precision, and token decimals sizes a position 10×–10⁸× wrong. | §3 Checked/fixed-point scaling; units commented at every conversion. |
| 7 | **Account substitution** | Caller passes a *different* valid oracle account (cheaper-to-manipulate asset, or attacker-controlled) where the program expected SOL/USD. | §1/identity — verify account **owner** + `feed_id`/`hex_id` matches the intended asset. |
| 8 | **Low quorum / wide spread (Switchboard)** | The median is computed from too few oracles, or oracles disagree wildly; one outlier moves it. | §2/§5 — require `min_samples`; gate on `std_dev`/`range` vs `mean`. |
| 9 | **Last-known-value fallback** | On feed outage the protocol "uses the previous price"; an attacker triggers/extends the outage and drains against the frozen mark. | §6 — fail-closed; never reuse last-known value for solvency. |
| 10 | **Unverified update level** | Accepting `Partial` (or unchecked) verification to save CU, weakening the guarantee that the update is genuine. | §1 — default to `Full` verification; only accept `Partial` with explicit, understood risk. |

> Historic incidents (Mango Markets, various lending protocols) follow vectors 2/4/5. Describe the
> *pattern* when teaching; **verify specifics before naming a protocol or amount** ([resources.md](resources.md)).

## Audit procedure

1. **Locate every price touch.** Grep for: `get_price_unchecked`, `get_price_no_older_than`,
   `PriceUpdateV2`, `PullFeedAccountData`, `QuoteVerifier`, `.value(`, `get_value(`, `feed_id`,
   `hex_id`, the Pyth/Switchboard program IDs, and client oracle imports.
2. **For each read, walk the checklist** below. A missing applicable control is a finding.
3. **Classify severity:**
   - **Critical** — value-extracting path (liquidation, borrow, swap pricing, settlement) missing §1, §2, §4, or §7.
   - **High** — missing §3 (scaling) or §5 (single source) on a value path; §9 last-known fallback.
   - **Medium** — wide/looser thresholds than justified; §10 Partial verification without rationale.
   - **Low/Info** — missing observability on fail-closed; undocumented thresholds.
4. **Propose the minimal fix** — point at the specific [safety-patterns.md](safety-patterns.md) section;
   prefer the smallest diff that closes the hole.

## Audit checklist (per price read)

```
[ ] §1 Staleness   — enforced getter w/ maximum_age/max_staleness; no get_price_unchecked / raw field
[ ] §2 Confidence  — conf/price or std_dev gated; lower bound for assets, upper for debt
[ ] §3 Exponent    — checked/fixed-point; oracle expo ↔ token decimals reconciled
[ ] §4 Manipulation— EMA/TWAP or multi-block for settlement/liquidation; no same-slot action; max-move cap
[ ] §5 Sourcing    — multi-source cross-check or justified single-source; sanity bounds
[ ] §1 Identity    — account owner verified; feed_id / hex_id == intended asset
[ ] §6 Fallback    — fail-closed; no last-known reuse; pause observable
[ ] §10 Verify lvl — Full verification (Pyth) unless Partial is explicitly justified
```

Scope: oracle-specific issues only. Defer generic program-security to `safe-solana-builder` / `trailofbits`.
