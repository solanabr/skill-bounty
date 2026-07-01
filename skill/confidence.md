# Confidence Interval Safety

Pyth publishes every price as a range: `price ± conf`. Most programs read `price` and discard `conf`. This is the second most common oracle safety gap — the confidence interval exists precisely to tell you how uncertain the market is about the current price, and ignoring it means you're treating a volatile, wide-spread moment the same as a calm, tight-spread one.

---

## The asymmetry principle

Confidence interval application is **directional** based on your exposure:

- **Valuing collateral you're accepting** → use `price - conf` (pessimistic low). You want to under-value what you hold, because if the price moves against you, this is what you'll actually get.
- **Valuing debt you're issuing** → use `price + conf` (pessimistic high). You want to over-value what you're owed, because undervaluing debt creates undercollateralized loans.
- **Checking health ratios** → apply asymmetrically to each side (pessimistic collateral, pessimistic debt).

```
Collateral: use (price - conf)   ← accept LESS value for what you hold
Debt:        use (price + conf)  ← assume MORE value for what you're owed

Health = pessimistic_collateral / pessimistic_debt
```

---

## Pyth: confidence-adjusted price (Rust, on-chain)

```rust
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

pub struct BoundedPrice {
    pub mid: i64,
    pub low: i64,   // price - conf (for collateral)
    pub high: i64,  // price + conf (for debt)
    pub expo: i32,
    pub conf_ratio_bps: u64, // conf / price in basis points
}

pub fn get_confidence_bounded_price(
    price_update: &Account<PriceUpdateV2>,
    feed_id: &[u8; 32],
    max_age_seconds: u64,
    max_conf_ratio_bps: u64, // e.g. 200 = 2%
) -> Result<BoundedPrice> {
    let clock = Clock::get()?;
    let price = price_update
        .get_price_no_older_than(&clock, max_age_seconds, feed_id)
        .map_err(|_| error!(OracleError::StalePriceFeed))?;

    require!(price.price > 0, OracleError::NegativeOrZeroPrice);

    // Confidence ratio in basis points: (conf * 10000) / price
    let conf_ratio_bps = price
        .conf
        .checked_mul(10_000)
        .ok_or(error!(OracleError::MathOverflow))?
        .checked_div(price.price as u64)
        .ok_or(error!(OracleError::MathOverflow))?;

    require!(
        conf_ratio_bps <= max_conf_ratio_bps,
        OracleError::ConfidenceIntervalTooWide
    );

    Ok(BoundedPrice {
        mid: price.price,
        low: price.price.saturating_sub(price.conf as i64),
        high: price.price.saturating_add(price.conf as i64),
        expo: price.exponent,
        conf_ratio_bps,
    })
}
```

### Usage in a lending protocol instruction

```rust
pub fn deposit_collateral(ctx: Context<DepositCollateral>, amount: u64) -> Result<()> {
    let bounded = get_confidence_bounded_price(
        &ctx.accounts.price_update,
        &EXPECTED_FEED_ID,
        MAX_AGE_STANDARD_OPS,
        200, // reject if conf/price > 2%
    )?;

    // Use the PESSIMISTIC LOW for collateral — undervalue what we're accepting
    let collateral_value_usd = apply_exponent(bounded.low, bounded.expo, amount)?;

    // ...rest of deposit logic
    Ok(())
}

pub fn borrow(ctx: Context<Borrow>, amount: u64) -> Result<()> {
    let bounded = get_confidence_bounded_price(
        &ctx.accounts.price_update,
        &EXPECTED_FEED_ID,
        MAX_AGE_LIQUIDATIONS,
        100, // tighter for borrows — reject if conf/price > 1%
    )?;

    // Use the PESSIMISTIC HIGH for debt — overvalue what we're issuing
    let debt_value_usd = apply_exponent(bounded.high, bounded.expo, amount)?;

    // ...rest of borrow logic
    Ok(())
}
```

---

## Exponent reconciliation

Pyth prices are stored as `price * 10^exponent` where `exponent` is typically negative (e.g., `-8` means the stored integer represents price to 8 decimal places). You must reconcile this with your token's decimal places before computing USD values.

```rust
/// Convert a Pyth price (with exponent) to a USD value for `token_amount` tokens.
/// token_decimals: the SPL token's decimal precision (e.g., 6 for USDC, 9 for SOL)
pub fn apply_exponent(
    pyth_price: i64,           // price.price or price.low/high
    pyth_expo: i32,            // price.exponent (usually negative)
    token_amount: u64,         // raw token amount (in smallest units)
    token_decimals: u8,        // token's decimal count
) -> Result<u64> {
    // Combined exponent: pyth_expo accounts for feed precision,
    // token_decimals accounts for token precision
    // net_expo = pyth_expo + token_decimals
    // If net_expo >= 0: multiply by 10^net_expo
    // If net_expo < 0:  divide by 10^(-net_expo)

    require!(pyth_price > 0, OracleError::NegativeOrZeroPrice);

    let net_expo = pyth_expo as i32 + token_decimals as i32;
    let price = pyth_price as u128;
    let amount = token_amount as u128;

    let usd_value = if net_expo >= 0 {
        price
            .checked_mul(amount)
            .ok_or(error!(OracleError::MathOverflow))?
            .checked_mul(10u128.pow(net_expo as u32))
            .ok_or(error!(OracleError::MathOverflow))?
    } else {
        price
            .checked_mul(amount)
            .ok_or(error!(OracleError::MathOverflow))?
            .checked_div(10u128.pow((-net_expo) as u32))
            .ok_or(error!(OracleError::MathOverflow))?
    };

    u64::try_from(usd_value).map_err(|_| error!(OracleError::MathOverflow))
}
```

> **Common mistake:** treating `price.exponent` as positive when it's negative, resulting in prices 10^16x too large. Always check: for BTC/USD, `pyth_expo` is typically `-8`, meaning a stored price of `4500000000` = $45.00.

---

## Switchboard: confidence from spread

Switchboard on-demand doesn't publish a `conf` field directly, but you can derive equivalent confidence from the response spread:

```typescript
function getSwitchboardConfidenceRatio(responses: sb.OracleResponse[]): number {
  if (responses.length < 2) return 0;
  
  const values = responses.map(r => r.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mid = responses.reduce((s, r) => s + r.value, 0) / responses.length;
  
  if (mid === 0) throw new Error("OracleError: Zero price from Switchboard");
  
  // Spread as a ratio of the midpoint
  return (max - min) / mid;
}

// Usage
const spread = getSwitchboardConfidenceRatio(responses);
const MAX_SPREAD = 0.02; // 2%
if (spread > MAX_SPREAD) {
  throw new Error(`OracleError: Switchboard spread ${(spread * 100).toFixed(2)}% exceeds max ${MAX_SPREAD * 100}%`);
}
```

---

## Confidence thresholds by protocol type

| Protocol type | Recommended max conf/price | Reasoning |
|---|---|---|
| Lending / collateral | 1% (100 bps) | Wide spreads signal market uncertainty; don't lend against uncertain collateral |
| Liquidation trigger | 0.5% (50 bps) | False liquidations from wide spreads destroy user trust |
| Perps / mark price | 2% (200 bps) | Slightly more tolerant but should circuit-break at 5% |
| Prediction markets | 5% (500 bps) | Settlement can tolerate more uncertainty at resolution |

---

## Error additions

```rust
#[error_code]
pub enum OracleError {
    // ... existing errors
    #[msg("Confidence interval too wide — market is too uncertain for this operation")]
    ConfidenceIntervalTooWide,
    #[msg("Price is zero or negative — feed may be in error state")]
    NegativeOrZeroPrice,
    #[msg("Arithmetic overflow in price calculation")]
    MathOverflow,
}
```
