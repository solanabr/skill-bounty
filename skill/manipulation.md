# Oracle Manipulation Resistance

Oracle manipulation is not theoretical. The Mango Markets exploit (October 2022, ~$114M) and Nirvana Finance exploit (July 2022, ~$3.5M) both succeeded because protocols acted on oracle prices without checking whether the price movement was plausible. The attack surface is: drive the oracle price up (by buying spot), use the inflated collateral value to borrow, drain the protocol.

Pyth and Switchboard's external data sources significantly reduce manipulation risk compared to on-chain DEX price oracles — but manipulation is still possible via coordinated market-wide activity. The defense is velocity limits, circuit breakers, and liquidation-path-specific hardening.

---

## Attack model: what manipulation looks like on-chain

```
Normal price update:  $100.00 → $100.05  (slot-over-slot delta: 0.05%)
Manipulation attempt: $100.00 → $135.00  (slot-over-slot delta: 35%)

A 35% price move in one slot is not impossible (SOL flash crashes), 
but it's a strong signal that warrants a halt, not automatic action.
```

The defense is not to assume all large moves are attacks — it's to **require human or governance confirmation** before acting on moves above a velocity threshold, specifically for high-value operations like liquidations.

---

## Price velocity check (Rust, on-chain)

Store the previous price in your protocol's state account and check the delta on each use:

```rust
#[account]
pub struct OracleState {
    pub last_price: i64,
    pub last_slot: u64,
    pub last_publish_time: i64,
    pub feed_id: [u8; 32],
}

pub const MAX_PRICE_CHANGE_BPS: u64 = 1000; // 10% per update — tune to your asset

pub fn check_price_velocity(
    oracle_state: &mut Account<OracleState>,
    new_price: i64,
    current_slot: u64,
) -> Result<()> {
    // Only check velocity if we have a recent reference point
    // Skip check if more than 10 slots have passed (normal gap after inactivity)
    if oracle_state.last_slot == 0 || 
       current_slot.saturating_sub(oracle_state.last_slot) > 10 {
        oracle_state.last_price = new_price;
        oracle_state.last_slot = current_slot;
        return Ok(());
    }

    let old_price = oracle_state.last_price;
    require!(old_price > 0, OracleError::NegativeOrZeroPrice);

    // Change in basis points: |new - old| / old * 10000
    let delta = (new_price - old_price).unsigned_abs();
    let delta_bps = delta
        .checked_mul(10_000)
        .ok_or(error!(OracleError::MathOverflow))?
        .checked_div(old_price as u64)
        .ok_or(error!(OracleError::MathOverflow))?;

    require!(
        delta_bps <= MAX_PRICE_CHANGE_BPS,
        OracleError::PriceVelocityExceeded
    );

    oracle_state.last_price = new_price;
    oracle_state.last_slot = current_slot;
    Ok(())
}
```

---

## Liquidation path hardening

Liquidations are the highest-value target for oracle manipulation. Apply a **tiered threshold** — the same price that's fine for a deposit check is not fine for triggering a liquidation:

```rust
pub enum OperationType {
    Deposit,
    Withdraw,
    Borrow,
    CheckHealth,
    TriggerLiquidation,  // ← highest risk, strictest rules
}

pub fn oracle_guard(
    price_update: &Account<PriceUpdateV2>,
    oracle_state: &mut Account<OracleState>,
    feed_id: &[u8; 32],
    op: OperationType,
) -> Result<BoundedPrice> {
    let (max_age, max_conf_bps, max_velocity_bps) = match op {
        OperationType::Deposit       => (60u64, 200u64, 2000u64),
        OperationType::Withdraw      => (60u64, 200u64, 2000u64),
        OperationType::Borrow        => (30u64, 100u64, 1000u64),
        OperationType::CheckHealth   => (30u64, 150u64, 1500u64),
        OperationType::TriggerLiquidation => (5u64, 50u64, 300u64), // strictest
    };

    let bounded = get_confidence_bounded_price(
        price_update, feed_id, max_age, max_conf_bps
    )?;

    // Velocity check is only critical for liquidations
    if matches!(op, OperationType::TriggerLiquidation | OperationType::Borrow) {
        check_price_velocity(oracle_state, bounded.mid, Clock::get()?.slot)?;
    }

    Ok(bounded)
}
```

---

## Minimum response quorum (Switchboard)

Switchboard aggregates responses from multiple oracle nodes. A manipulated response from one node should be outvoted by the others. But if `num_success` is low (e.g., only 1 or 2 nodes responded), the "consensus" value isn't actually a consensus.

```rust
use switchboard_on_demand::PullFeedAccountData;

pub const MIN_ORACLE_RESPONSES: u32 = 5;

pub fn check_switchboard_quorum(feed_account: &AccountInfo) -> Result<i128> {
    let feed = PullFeedAccountData::parse(feed_account)
        .map_err(|_| error!(OracleError::InvalidFeedAccount))?;

    require!(
        feed.result.num_success >= MIN_ORACLE_RESPONSES,
        OracleError::InsufficientOracleResponses
    );

    // Also check min/max response spread — large spread with few responses is suspicious
    let spread = feed.result.max_response
        .saturating_sub(feed.result.min_response)
        .unsigned_abs();

    if feed.result.value.abs() > 0 {
        let spread_bps = spread
            .checked_mul(10_000)
            .ok_or(error!(OracleError::MathOverflow))?
            .checked_div(feed.result.value.unsigned_abs())
            .ok_or(error!(OracleError::MathOverflow))?;

        require!(
            spread_bps <= 500, // 5% max response spread
            OracleError::OracleResponseSpreadTooWide
        );
    }

    Ok(feed.result.value)
}
```

---

## TypeScript: pre-flight manipulation check (client-side)

Run this before building the transaction — it lets you surface manipulation signals to the user before submitting:

```typescript
interface ManipulationCheckResult {
  safe: boolean;
  reason?: string;
  currentPrice: number;
  previousPrice?: number;
  deltaPercent?: number;
}

async function runManipulationPreFlight(
  feedPubkey: PublicKey,
  connection: Connection,
  previousPrice?: number
): Promise<ManipulationCheckResult> {
  const [updateIx, responses, success] = await new sb.PullFeed(
    connection, feedPubkey
  ).fetchUpdateIx();

  if (!success || !responses.length) {
    return { safe: false, reason: "Feed fetch failed", currentPrice: 0 };
  }

  const currentPrice = responses.reduce((s, r) => s + r.value, 0) / responses.length;

  if (previousPrice !== undefined) {
    const deltaPercent = Math.abs((currentPrice - previousPrice) / previousPrice) * 100;
    if (deltaPercent > 10) {
      return {
        safe: false,
        reason: `Price moved ${deltaPercent.toFixed(2)}% since last read — possible manipulation or extreme volatility`,
        currentPrice,
        previousPrice,
        deltaPercent,
      };
    }
  }

  const spread = (Math.max(...responses.map(r => r.value)) -
                  Math.min(...responses.map(r => r.value))) / currentPrice * 100;

  if (spread > 2) {
    return {
      safe: false,
      reason: `Oracle response spread ${spread.toFixed(2)}% is too wide`,
      currentPrice,
    };
  }

  return { safe: true, currentPrice };
}
```

---

## Error additions

```rust
#[error_code]
pub enum OracleError {
    // ... existing errors
    #[msg("Price moved too fast between updates — possible manipulation or extreme event")]
    PriceVelocityExceeded,
    #[msg("Insufficient oracle node responses for this operation")]
    InsufficientOracleResponses,
    #[msg("Oracle response spread between nodes is too wide")]
    OracleResponseSpreadTooWide,
}
```
