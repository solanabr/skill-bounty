---
title: Oracle Safety & Price Feed Hygiene
description: Preventing oracle manipulation, flash loan attacks, and stale price consumption in Solana DeFi protocols.
---

# Oracle Safety & Price Feed Hygiene

## Core Risk

Protocols that rely on single on-chain price sources (e.g. raw AMM spot price) are vulnerable to flash loan attacks that manipulate price within a single transaction. A single manipulated price feed can drain an entire lending market.

---

## What NOT to Do

```rust
// ❌ BAD: Raw AMM spot price — manipulable within one transaction
let price = pool.reserve_a / pool.reserve_b;

// ❌ BAD: Unchecked oracle — no staleness validation
let price_feed = &ctx.accounts.price_feed;
let price = price_feed.get_price(); // ignores publishTime

// ❌ BAD: Single oracle source for collateral decisions
// One compromised feed = protocol drain
```

---

## Pattern 1: Pyth Network (Primary)

```rust
use pyth_solana_receiver_sdk::price_update::{PriceUpdateV2, get_feed_id_from_hex};

pub const MAX_PRICE_AGE_SECONDS: u64 = 60;
pub const MAX_CONFIDENCE_RATIO: u64 = 100; // conf must be < 1% of price

pub fn get_validated_price(price_update: &Account<PriceUpdateV2>) -> Result<i64> {
    // Feed IDs: https://pyth.network/developers/price-feed-ids#solana-mainnet-beta
    let feed_id = get_feed_id_from_hex(
        "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43" // SOL/USD
    )?;

    let price = price_update.get_price_no_older_than(
        &Clock::get()?,
        MAX_PRICE_AGE_SECONDS,
        &feed_id,
    )?;

    // Reject prices with abnormally wide confidence intervals
    // Wide spread = oracle is uncertain = don't make financial decisions on it
    require!(
        price.conf < (price.price.unsigned_abs() / MAX_CONFIDENCE_RATIO),
        ErrorCode::OraclePriceUnreliable
    );

    // price.price is i64, price.exponent is i32
    // Normalize: price_usd = price.price * 10^(price.exponent)
    Ok(price.price)
}

// In your accounts struct:
#[derive(Accounts)]
pub struct Collateralize<'info> {
    pub price_update: Account<'info, PriceUpdateV2>,
    // ...
}
```

---

## Pattern 2: Switchboard (Secondary / Cross-validation)

```rust
use switchboard_solana::AggregatorAccountData;

pub fn get_switchboard_price(
    aggregator: &AccountLoader<AggregatorAccountData>,
) -> Result<f64> {
    let feed = aggregator.load()?;

    // Check staleness
    let result = feed.get_result()?;
    let now = Clock::get()?.unix_timestamp;
    require!(
        now - result.min_response_timestamp < 60,
        ErrorCode::StaleSwitchboardFeed
    );

    let price: f64 = result.try_into()?;
    Ok(price)
}
```

---

## Pattern 3: Circuit Breaker

Halt protocol operations if price moves abnormally within a single slot. Prevents exploits that rely on sudden oracle manipulation.

```rust
pub const MAX_PRICE_MOVE_BPS: u64 = 1000; // 10% max move per update

#[account]
pub struct PriceCircuitBreaker {
    pub last_price: i64,
    pub last_update_slot: u64,
    pub is_tripped: bool,
    pub trip_count: u32,
}

pub fn check_circuit_breaker(
    breaker: &mut Account<PriceCircuitBreaker>,
    new_price: i64,
) -> Result<()> {
    if breaker.last_price == 0 {
        // First observation — initialize
        breaker.last_price = new_price;
        breaker.last_update_slot = Clock::get()?.slot;
        return Ok(());
    }

    let price_diff = (new_price - breaker.last_price).unsigned_abs();
    let move_bps = price_diff
        .checked_mul(10_000)
        .unwrap_or(u64::MAX)
        .checked_div(breaker.last_price.unsigned_abs())
        .unwrap_or(u64::MAX);

    if move_bps > MAX_PRICE_MOVE_BPS {
        breaker.is_tripped = true;
        breaker.trip_count += 1;
        emit!(CircuitBreakerTripped {
            last_price: breaker.last_price,
            new_price,
            move_bps,
            slot: Clock::get()?.slot,
        });
        return Err(ErrorCode::CircuitBreakerTripped.into());
    }

    breaker.last_price = new_price;
    breaker.last_update_slot = Clock::get()?.slot;
    Ok(())
}
```

---

## Pattern 4: Dual Oracle Validation (Lending Protocols)

For collateral and liquidation decisions, cross-validate two independent oracle sources. Only proceed if both are within acceptable deviation.

```rust
pub const MAX_ORACLE_DEVIATION_BPS: u64 = 200; // 2% max spread between oracles

pub fn get_safe_price(
    pyth_price: i64,
    switchboard_price: i64,
) -> Result<i64> {
    let diff = (pyth_price - switchboard_price).unsigned_abs();
    let deviation_bps = diff
        .checked_mul(10_000)
        .unwrap_or(u64::MAX)
        .checked_div(pyth_price.unsigned_abs())
        .unwrap_or(u64::MAX);

    require!(
        deviation_bps <= MAX_ORACLE_DEVIATION_BPS,
        ErrorCode::OracleDeviationTooHigh
    );

    // Use the more conservative (lower) price for collateral decisions
    // to protect against manipulation of either source
    Ok(pyth_price.min(switchboard_price))
}
```

---

## Checklist

- [ ] No raw AMM spot price used for collateral, borrowing, or liquidation decisions
- [ ] All oracle feeds validate `publishTime` within a staleness window (≤ 60s)
- [ ] Confidence interval bounds enforced — wide-spread prices rejected
- [ ] Circuit breaker logic exists for abnormal single-slot price moves
- [ ] Lending/collateral protocols use dual oracle cross-validation
- [ ] Conservative price (lower of two sources) used for collateral valuation
- [ ] Oracle address is stored in on-chain config and requires governance to change
