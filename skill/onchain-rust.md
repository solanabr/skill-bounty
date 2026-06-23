# On-chain Rust — reading prices in programs

> Safety rules: [safety-patterns.md](safety-patterns.md). Provider APIs: [pyth.md](pyth.md) /
> [switchboard.md](switchboard.md). Generic Anchor/Pinocchio setup: `solana-dev-skill`.

The on-chain program is the trust boundary. Two invariants: validate that the account is the expected
oracle account, and always read → check → use (never read → use directly).

## Anchor

Constrain the price account so a caller cannot substitute a different one, then read through the
staleness-enforcing getter.

```rust
use anchor_lang::prelude::*;
use pyth_solana_receiver_sdk::price_update::{get_feed_id_from_hex, PriceUpdateV2};

#[derive(Accounts)]
pub struct ConsumePrice<'info> {
    pub price_update: Account<'info, PriceUpdateV2>,
    pub clock: Sysvar<'info, Clock>,
}

pub fn handler(ctx: Context<ConsumePrice>) -> Result<()> {
    let clock = Clock::get()?;
    let feed_id = get_feed_id_from_hex(SOL_USD_FEED_HEX)?;

    let price = ctx.accounts.price_update
        .get_price_no_older_than(&clock, MAX_AGE_SECONDS, &feed_id)?;

    require!(price.price > 0, OracleError::NonPositivePrice);
    let conf_bps = (price.conf as u128 * 10_000) / (price.price as u128);
    require!(conf_bps <= MAX_CONF_RATIO_BPS, OracleError::ConfidenceTooWide);
    // ... checked exponent scaling against token decimals ...
    Ok(())
}
```

For Switchboard in Anchor, validate the account's owner is the Switchboard program (use
`AccountInfo` + an explicit owner check, or the provided account type), then
`PullFeedAccountData::parse` / `QuoteVerifier` as in [switchboard.md](switchboard.md). The `QuoteVerifier`
path additionally requires the **SlotHashes** and **Instructions** sysvars as accounts.

## Pinocchio

When CU matters, Pinocchio skips Anchor's overhead — but you lose automatic owner/discriminator checks
and must do them by hand. This is where account-substitution bugs occur.

```rust
// Pinocchio skeleton — generic plumbing: solana-dev-skill
// 1. Assert price_account.owner() == &PYTH_RECEIVER_PROGRAM_ID
// 2. Deserialize PriceUpdateV2 from price_account data
// 3. get_price_no_older_than(&clock, MAX_AGE_SECONDS, &expected_feed_id)?
// 4. apply safety-patterns.md (conf gate, bounds, scaling)
```

Only use Pinocchio here when a benchmark shows the read is CU-bound; the safety checks are identical.

## Account validation

For any oracle account, enforce:

- **Owner** — expected oracle program (Pyth receiver / Switchboard). Anchor's typed account handles this; Pinocchio/native must assert explicitly.
- **Feed identity** — `feed_id` (Pyth) or `feed.hex_id()` (Switchboard) equals the expected asset. Pass the expected id; don't trust whatever the account contains.
- **Account type** — reject wrong type even if owner matches.

## CU

- `PriceUpdateV2` deserialize + verified getter: modest, not free.
- `QuoteVerifier`: more expensive than reading a cranked `PullFeedAccountData`. Trade-off: provable freshness vs CU.
- Posting happens client-side (see [client-integration.md](client-integration.md)).
- Profile with `/profile-cu` on hot paths.

## Error handling

Map `GetPriceError` / `OnDemandError` to program errors and abort. Never `unwrap_or` a default price.

```rust
#[error_code]
pub enum OracleError {
    #[msg("price is stale")] StalePrice,
    #[msg("confidence interval too wide")] ConfidenceTooWide,
    #[msg("price is non-positive")] NonPositivePrice,
    #[msg("oracle account did not match the expected feed")] FeedMismatch,
}
```
