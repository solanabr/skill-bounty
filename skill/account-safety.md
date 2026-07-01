# Oracle Account Safety

Account substitution is the most direct oracle attack on Solana: an attacker passes a fake account — controlled by them, with an inflated price — in place of the legitimate oracle account. The program then reads a price the attacker set.

This is a Solana-specific attack surface that doesn't exist in the same form on EVM chains. Because accounts are passed explicitly as instruction arguments, any account constraint not enforced on-chain can be exploited.

---

## The attack

```
Legitimate call:
  ix accounts: [..., real_pyth_feed_account, ...]
  real_pyth_feed_account.price = $100

Malicious call:
  ix accounts: [..., fake_account_with_attacker_data, ...]
  fake_account_with_attacker_data.price = $99999
```

If your program just reads `price_update.price` without checking that `price_update.key()` matches your expected feed address, the attacker's price goes through.

---

## Defense layer 1: hardcode feed addresses

The most reliable defense: store expected oracle account pubkeys in your program or config, and verify them on every instruction.

```rust
// In a constants file:
pub mod oracle_feeds {
    use anchor_lang::prelude::*;

    // Pyth feed IDs (hex) — verify these at https://pyth.network/developers/price-feed-ids
    pub const SOL_USD_FEED_ID: &str =
        "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";
    pub const BTC_USD_FEED_ID: &str =
        "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43";
    pub const ETH_USD_FEED_ID: &str =
        "0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace";
    pub const USDC_USD_FEED_ID: &str =
        "0xeaa020c61cc479712813461ce153894a96a6c00b21ed0cfc2798d1f9a9e9c94a";

    // Pyth Solana Receiver Program (mainnet)
    pub const PYTH_RECEIVER_PROGRAM: &str =
        "rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ";

    // Switchboard On-Demand Program (mainnet)
    pub const SWITCHBOARD_PROGRAM: &str =
        "SBondMDrcV3K4kxZR1HNVT7osZxAHVHgYXL5Ze1oMUv";
}
```

### Anchor constraint enforcement

```rust
use pyth_solana_receiver_sdk::price_update::{PriceUpdateV2, get_feed_id_from_hex};

#[derive(Accounts)]
pub struct Borrow<'info> {
    #[account(mut)]
    pub borrower: Signer<'info>,

    /// CHECK: verified below against expected feed ID
    pub price_update: Account<'info, PriceUpdateV2>,

    // ...other accounts
}

pub fn borrow(ctx: Context<Borrow>, amount: u64) -> Result<()> {
    let feed_id = get_feed_id_from_hex(oracle_feeds::SOL_USD_FEED_ID)
        .map_err(|_| error!(OracleError::InvalidFeedId))?;

    // The SDK's get_price_no_older_than internally verifies:
    // 1. The account is owned by the Pyth receiver program
    // 2. The account contains a price for the specified feed_id
    // This prevents substituting a valid Pyth account for a different asset
    let price = ctx.accounts.price_update
        .get_price_no_older_than(&Clock::get()?, MAX_AGE_LIQUIDATIONS, &feed_id)
        .map_err(|_| error!(OracleError::InvalidFeedAccount))?;

    // ...
    Ok(())
}
```

> The feed_id verification in `get_price_no_older_than` means that passing a valid Pyth BTC feed account when a SOL feed is expected will also fail — the feed ID embedded in the account won't match.

---

## Defense layer 2: verify account ownership on-chain

If you're reading oracle accounts without using the Pyth SDK's built-in verification (e.g., Switchboard, or custom oracles), manually verify account ownership:

```rust
pub fn verify_oracle_account_owner(
    feed_account: &AccountInfo,
    expected_program: &Pubkey,
) -> Result<()> {
    require!(
        feed_account.owner == expected_program,
        OracleError::InvalidOracleOwner
    );
    Ok(())
}

// Usage in Switchboard integration
pub fn use_switchboard_feed(
    ctx: Context<MyInstruction>,
) -> Result<()> {
    let switchboard_program = Pubkey::from_str(oracle_feeds::SWITCHBOARD_PROGRAM)
        .map_err(|_| error!(OracleError::InvalidFeedId))?;

    verify_oracle_account_owner(
        &ctx.accounts.switchboard_feed.to_account_info(),
        &switchboard_program,
    )?;

    // Now safe to parse
    let feed = PullFeedAccountData::parse(&ctx.accounts.switchboard_feed)
        .map_err(|_| error!(OracleError::InvalidFeedAccount))?;

    // ...
    Ok(())
}
```

---

## Defense layer 3: expected account address in Anchor constraint

For maximum safety, store the expected oracle pubkey in your protocol config and enforce it with an Anchor constraint:

```rust
#[account]
pub struct ProtocolConfig {
    pub admin: Pubkey,
    pub sol_usd_oracle: Pubkey,   // stored at init, enforced per-ix
    pub btc_usd_oracle: Pubkey,
    // ...
}

#[derive(Accounts)]
pub struct Liquidate<'info> {
    #[account(has_one = sol_usd_oracle)]
    pub config: Account<'info, ProtocolConfig>,

    /// The oracle field name must match the config field name for has_one
    pub sol_usd_oracle: Account<'info, PriceUpdateV2>,

    // ...
}
```

`has_one = sol_usd_oracle` in Anchor enforces that `config.sol_usd_oracle == ctx.accounts.sol_usd_oracle.key()`. Passing any other account will fail account validation before your instruction body runs.

---

## What NOT to do

```rust
// ❌ Reading from any account without ownership check
let price_data = SomeStruct::try_from_slice(&mystery_account.data.borrow())?;

// ❌ Accepting oracle pubkey as user input without validation
pub fn set_oracle(ctx: Context<SetOracle>, oracle_pubkey: Pubkey) -> Result<()> {
    ctx.accounts.config.oracle = oracle_pubkey; // no validation — attacker can set their own account
    Ok(())
}

// ❌ Using account key without feed_id verification
// (allows valid Pyth BTC account to be used when SOL is expected)
let price = ctx.accounts.price_update.get_price_unchecked_no_older_than(&clock, 60)?;

// ✅ Feed ID verification + SDK ownership check + optionally has_one constraint
let price = ctx.accounts.price_update
    .get_price_no_older_than(&clock, 60, &expected_feed_id)?;
```

---

## Error additions

```rust
#[error_code]
pub enum OracleError {
    // ... existing errors
    #[msg("Oracle account is not owned by the expected oracle program")]
    InvalidOracleOwner,
    #[msg("Oracle account does not match the expected feed address")]
    OracleAccountMismatch,
}
```
