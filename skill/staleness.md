# Oracle Staleness Checks

A price feed that hasn't been updated is worse than no price at all — you act on a snapshot of the market that no longer exists. This is the most common oracle safety gap in production Solana programs.

---

## Why staleness matters

Validators can skip oracle crank transactions during high network load. During the Solana congestion events of 2022–2024, price feeds regularly fell 30–120 seconds behind during the exact moments of high volatility when accurate pricing was most critical — precisely when liquidations and large position changes trigger.

A stale feed doesn't error. It silently returns an old price.

---

## Pyth: staleness check (Rust, on-chain)

```rust
use pyth_solana_receiver_sdk::price_update::{PriceUpdateV2, get_feed_id_from_hex};
use anchor_lang::prelude::*;

// In your instruction handler:
pub fn check_pyth_staleness(
    price_update: &Account<PriceUpdateV2>,
    feed_id_hex: &str,
    max_age_seconds: u64,
) -> Result<i64> {
    let feed_id = get_feed_id_from_hex(feed_id_hex)
        .map_err(|_| error!(OracleError::InvalidFeedId))?;

    // get_price_no_older_than enforces staleness internally
    // It returns Err if publish_time < Clock::get()?.unix_timestamp - max_age_seconds
    let price = price_update
        .get_price_no_older_than(&Clock::get()?, max_age_seconds, &feed_id)
        .map_err(|_| error!(OracleError::StalePriceFeed))?;

    Ok(price.price)
}
```

> **Do not use `get_price_unchecked`** in production. It skips the staleness check entirely. It exists for testing only.

### Recommended max_age_seconds by operation type

```rust
pub const MAX_AGE_STANDARD_OPS: u64 = 60;      // Deposits, withdrawals, general reads
pub const MAX_AGE_LIQUIDATIONS: u64 = 10;       // Liquidation triggers — tighter window
pub const MAX_AGE_COLLATERAL_SNAPSHOT: u64 = 30; // Collateral health checks
```

Use a **stricter threshold for liquidations** than for standard operations. A liquidation based on a 90-second-old price is a liability even if the system allows 120-second-old prices for other operations.

---

## Pyth: manual staleness check (when you need the raw price struct)

If you need access to `conf` and `expo` before the staleness check (e.g., to log them), fetch manually but verify immediately after:

```rust
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

pub fn fetch_and_verify_pyth(
    price_update: &Account<PriceUpdateV2>,
    feed_id: &[u8; 32],
    max_age_seconds: u64,
) -> Result<PriceData> {
    let clock = Clock::get()?;
    let price = price_update
        .get_price_no_older_than(&clock, max_age_seconds, feed_id)
        .map_err(|_| error!(OracleError::StalePriceFeed))?;

    // price.publish_time is guaranteed < clock.unix_timestamp - max_age_seconds at this point
    Ok(PriceData {
        price: price.price,
        conf: price.conf,
        expo: price.exponent,
        publish_time: price.publish_time,
    })
}
```

---

## Switchboard On-Demand: staleness check

Switchboard on-demand feeds are pull-based — the consumer fetches the update instruction and includes it in their transaction. This changes the staleness model: by construction, the price is fetched at transaction time. But you must still verify the slot/timestamp of the result.

```typescript
import * as sb from "@switchboard-xyz/on-demand";

async function fetchSwitchboardWithStalenessCheck(
  feedPubkey: PublicKey,
  connection: Connection,
  maxAgeSlots: number = 25 // ~10 seconds at 400ms/slot
): Promise<{ value: number; slot: bigint }> {
  const feed = new sb.PullFeed(connection, feedPubkey);
  
  // fetchUpdateIx gets the update instruction AND the current value
  const [updateIx, responses, success] = await feed.fetchUpdateIx();
  
  if (!success || responses.length === 0) {
    throw new Error("OracleError: Switchboard fetch failed");
  }

  const currentSlot = await connection.getSlot();
  const resultSlot = responses[0].slot;

  if (currentSlot - resultSlot > maxAgeSlots) {
    throw new Error(`OracleError: Switchboard result is ${currentSlot - resultSlot} slots old (max: ${maxAgeSlots})`);
  }

  return {
    value: responses[0].value,
    slot: resultSlot,
  };
}
```

### Switchboard: on-chain slot staleness (Rust)

```rust
// In your on-chain program, after CPI to Switchboard's update instruction:
use switchboard_on_demand::PullFeedAccountData;

pub fn check_switchboard_staleness(
    feed_account: &AccountInfo,
    max_staleness_slots: u64,
) -> Result<i128> {
    let feed_data = PullFeedAccountData::parse(feed_account)
        .map_err(|_| error!(OracleError::InvalidFeedAccount))?;

    let clock = Clock::get()?;
    let staleness = clock.slot.saturating_sub(feed_data.result.slot);

    require!(
        staleness <= max_staleness_slots,
        OracleError::StalePriceFeed
    );

    Ok(feed_data.result.value)
}
```

---

## Anti-patterns

```rust
// ❌ Never do this — skips staleness entirely
let price = price_update.get_price_unchecked(&feed_id)?;

// ❌ Never do this — 0 means accept any age, including hours-old data
let price = price_update.get_price_no_older_than(&clock, 0, &feed_id)?;

// ❌ Comparing publish_time to wall clock from an untrusted source
// Always use Clock::get()?.unix_timestamp on-chain, never a passed-in timestamp

// ✅ Correct: use the SDK's built-in staleness gate
let price = price_update.get_price_no_older_than(&clock, MAX_AGE_LIQUIDATIONS, &feed_id)?;
```

---

## Error definitions (add to your program)

```rust
#[error_code]
pub enum OracleError {
    #[msg("Price feed is stale — publish_time is too old for this operation")]
    StalePriceFeed,
    #[msg("Invalid feed ID format")]
    InvalidFeedId,
    #[msg("Invalid oracle account")]
    InvalidFeedAccount,
}
```
