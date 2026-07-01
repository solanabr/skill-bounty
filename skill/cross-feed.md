# Cross-Feed Reconciliation

Using two independent oracle sources and comparing them is the highest-confidence manipulation detection available on Solana. If Pyth and Switchboard disagree by more than your threshold, it's a strong signal that one feed is compromised, stale, or being manipulated — and the right response is to halt the operation, not pick one.

---

## When to use cross-feed reconciliation

Cross-feed checking adds compute and cost. Apply it selectively:

| Operation | Recommendation |
|---|---|
| Liquidation triggers | **Always** — a manipulated liquidation harms users irreversibly |
| Large borrow (>$50k equivalent) | **Yes** — economic incentive to attack is high |
| Standard deposits/withdrawals | **Optional** — single feed with strong staleness/confidence checks is usually sufficient |
| Health factor display (read-only) | **No** — not worth the compute for a UI call |

---

## Pyth vs Switchboard reconciliation (TypeScript, client-side)

Run this as a pre-flight before submitting a high-value transaction:

```typescript
import * as sb from "@switchboard-xyz/on-demand";
import { PythSolanaReceiver } from "@pythnetwork/pyth-solana-receiver";

interface ReconciliationResult {
  reconciled: boolean;
  pythPrice: number;
  switchboardPrice: number;
  divergencePercent: number;
  reason?: string;
}

async function reconcileFeeds(
  connection: Connection,
  pythFeedIdHex: string,
  switchboardFeedPubkey: PublicKey,
  maxDivergencePercent: number = 1.0
): Promise<ReconciliationResult> {
  // Fetch Pyth price
  const receiver = new PythSolanaReceiver({ connection, wallet: null as any });
  const pythConnection = receiver.connection;

  // Fetch Switchboard price
  const sbFeed = new sb.PullFeed(connection, switchboardFeedPubkey);
  const [, responses, success] = await sbFeed.fetchUpdateIx();

  if (!success || !responses.length) {
    return {
      reconciled: false,
      pythPrice: 0,
      switchboardPrice: 0,
      divergencePercent: 0,
      reason: "Switchboard fetch failed",
    };
  }

  const switchboardPrice =
    responses.reduce((s, r) => s + r.value, 0) / responses.length;

  // Pyth: read from on-chain account directly for comparison
  // In practice you'd fetch this from the pythSolanaReceiver price accounts
  // or from Hermes REST API for pre-flight comparison
  const pythResponse = await fetch(
    `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${pythFeedIdHex}`
  );
  const pythData = await pythResponse.json();
  const rawPyth = pythData.parsed?.[0]?.price;

  if (!rawPyth) {
    return {
      reconciled: false,
      pythPrice: 0,
      switchboardPrice,
      divergencePercent: 0,
      reason: "Pyth Hermes fetch failed",
    };
  }

  const pythPrice =
    Number(rawPyth.price) * Math.pow(10, rawPyth.expo);

  const divergencePercent =
    (Math.abs(pythPrice - switchboardPrice) / pythPrice) * 100;

  if (divergencePercent > maxDivergencePercent) {
    return {
      reconciled: false,
      pythPrice,
      switchboardPrice,
      divergencePercent,
      reason: `Feed divergence ${divergencePercent.toFixed(2)}% exceeds max ${maxDivergencePercent}% — halting`,
    };
  }

  return { reconciled: true, pythPrice, switchboardPrice, divergencePercent };
}

// Usage before a liquidation transaction:
const check = await reconcileFeeds(
  connection,
  "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", // SOL/USD
  SWITCHBOARD_SOL_USD_FEED,
  1.0 // max 1% divergence
);

if (!check.reconciled) {
  throw new Error(`Oracle reconciliation failed: ${check.reason}`);
}
```

---

## On-chain reconciliation (Rust, two-feed instruction)

When both feeds must be verified on-chain (e.g., a two-oracle liquidation guard):

```rust
#[derive(Accounts)]
pub struct LiquidateWithDualOracle<'info> {
    pub liquidator: Signer<'info>,

    pub pyth_price_update: Account<'info, PriceUpdateV2>,

    /// CHECK: verified by owner + feed discriminator below
    pub switchboard_feed: AccountInfo<'info>,

    #[account(has_one = pyth_price_update)]
    pub config: Account<'info, ProtocolConfig>,
}

pub fn liquidate_with_dual_oracle(
    ctx: Context<LiquidateWithDualOracle>,
) -> Result<()> {
    // Gate 1: get Pyth price
    let feed_id = get_feed_id_from_hex(SOL_USD_FEED_ID)
        .map_err(|_| error!(OracleError::InvalidFeedId))?;
    let pyth = ctx.accounts.pyth_price_update
        .get_price_no_older_than(&Clock::get()?, MAX_AGE_LIQUIDATIONS, &feed_id)
        .map_err(|_| error!(OracleError::StalePriceFeed))?;
    let pyth_price = pyth.price; // raw Pyth integer

    // Gate 2: get Switchboard price
    verify_oracle_account_owner(
        &ctx.accounts.switchboard_feed,
        &SWITCHBOARD_PROGRAM_PUBKEY,
    )?;
    let sb_feed = PullFeedAccountData::parse(&ctx.accounts.switchboard_feed)
        .map_err(|_| error!(OracleError::InvalidFeedAccount))?;
    let sb_value = sb_feed.result.value; // raw Switchboard i128

    // Gate 3: reconcile
    // Normalize both to same precision for comparison
    // pyth_price has pyth.exponent applied; sb_value is in native units
    // This normalization depends on your specific feeds — always verify units
    let pyth_normalized = scale_pyth_to_switchboard_units(
        pyth_price, pyth.exponent, sb_feed.min_sample_size
    )?;

    let divergence_bps = (pyth_normalized - sb_value).unsigned_abs()
        .checked_mul(10_000)
        .ok_or(error!(OracleError::MathOverflow))?
        .checked_div(pyth_normalized.unsigned_abs())
        .ok_or(error!(OracleError::MathOverflow))?;

    require!(
        divergence_bps <= MAX_CROSS_FEED_DIVERGENCE_BPS,
        OracleError::CrossFeedDivergence
    );

    // Proceed with liquidation using the more conservative (lower) price for collateral
    let safe_price = pyth_normalized.min(sb_value);

    // ...liquidation logic
    Ok(())
}
```

---

## What to do when feeds diverge

```
Feed divergence detected (Pyth: $45.22, Switchboard: $41.80, delta: 7.8%)

Options, in order of safety:
1. Halt the operation — require divergence to resolve before proceeding
2. Use the more conservative value (lower for collateral, higher for debt)
3. Emit an event and halt, allowing governance to resume manually

NEVER:
- Pick the feed you trust more without on-chain enforcement
- Average the two feeds (an attacker only needs to compromise one)
- Log the divergence and proceed anyway
```

---

## Error additions

```rust
#[error_code]
pub enum OracleError {
    // ... existing errors
    #[msg("Pyth and Switchboard feeds diverge beyond acceptable threshold — possible manipulation")]
    CrossFeedDivergence,
}
```
