# Pyth — pull oracle on Solana

> Safety rules for every read: [safety-patterns.md](safety-patterns.md).
> Verify versions, program IDs, and feed IDs: [resources.md](resources.md).

**Stack:** `pyth-solana-receiver-sdk` **v2.0.0** (on-chain consumer), `@pythnetwork/pyth-solana-receiver`
(client posting), Hermes (off-chain price service).

## Pull model

Pyth on Solana is a pull oracle. Prices live off-chain on Pythnet and are served by Hermes. To use a
price on-chain, someone posts a signed VAA into a `PriceUpdateV2` account via the receiver program, then
your instruction reads it.

```
Pythnet → Hermes → VAA → PriceUpdateV2 (receiver program) → your program
```

A price is only as fresh as the last post. Staleness is your responsibility.

**Program IDs (mainnet — verify in [resources.md](resources.md)):**
- Receiver program: `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ`
- Price feed program: `pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT`

> Program IDs differ per cluster (mainnet/devnet). Never hardcode without checking the network.

## Feed IDs

Each asset has a 32-byte feed ID (64-char hex). Look it up in the official registry
([resources.md](resources.md)) — a wrong feed ID prices the wrong asset.

```rust
use pyth_solana_receiver_sdk::price_update::get_feed_id_from_hex;
let feed_id: [u8; 32] = get_feed_id_from_hex("0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d")?;
```

## Getters

`PriceUpdateV2` exposes exactly three methods (v2.0.0):

```rust
// Use in production. Full verification + staleness check.
pub fn get_price_no_older_than(
    &self, clock: &Clock, maximum_age: u64, feed_id: &FeedId,
) -> Result<Price, GetPriceError>;

// Accept Partial verification. Understand the weaker trust guarantee before using.
pub fn get_price_no_older_than_with_custom_verification_level(
    &self, clock: &Clock, maximum_age: u64, feed_id: &FeedId, verification_level: VerificationLevel,
) -> Result<Price, GetPriceError>;

// No staleness or verification check. Tests and tooling only.
pub fn get_price_unchecked(&self, feed_id: &FeedId) -> Result<Price, GetPriceError>;
```

`get_price_unchecked` in a production path is the single most common source of stale-price exploits.
`VerificationLevel::Full` verifies all Wormhole guardian signatures; `Partial` is cheaper but weaker.

## The `Price` struct

```rust
pub struct Price {
    pub price: i64,        // mantissa
    pub conf: u64,         // ~1 stddev, same scale as price
    pub exponent: i32,     // real value = price * 10^exponent (usually negative, e.g. -8)
    pub publish_time: i64, // unix seconds
}
```

Apply [safety-patterns.md](safety-patterns.md): `conf` → §2, `exponent` → §3, `publish_time` → enforced by the getter (§1).

## Anti-substitution

A `PriceUpdateV2` account is just an account — a caller can pass a different valid Pyth account. The
`feed_id` argument binds the read to the asset: `get_price_no_older_than` errors if the account doesn't
carry that feed_id. Always pass the expected feed_id as a constant or config, and additionally constrain
the account owner to the receiver program (see [onchain-rust.md](onchain-rust.md)).

## EMA / time-averaged price

For settlement and manipulation resistance you often want a time-averaged price. v2.0.0 caveat:
`PriceUpdateV2` has no `get_ema_price_no_older_than` — only the three getters above. EMA fields exist
in `price_message` but are unchecked; validate `publish_time` manually if you use them. For a checked
guarantee, build your own TWAP from confirmed spot reads. Verify the current EMA API in
[resources.md](resources.md) before relying on it.

## Posting (client side)

Posting happens client-side; the on-chain program only reads. Flow:

1. Fetch the latest signed update from Hermes for your feed ID(s).
2. Build post instructions via `@pythnetwork/pyth-solana-receiver`.
3. Either use an ephemeral update account (create + post + consume + close in one tx — cheapest, atomic)
   or a persisted account (keeper refreshes it; multiple readers share it).
4. For ephemeral accounts, place the consume instruction after the post in the same transaction.
5. Close ephemeral accounts to reclaim rent.

See [client-integration.md](client-integration.md) for the full `@solana/kit` wiring.

Posting verifies Wormhole signatures and writes an account — it costs CU and (for persisted accounts) rent.

## Pyth Lazer

A separate lower-latency product with a different account model. Verify Solana consumer SDK support
in [resources.md](resources.md) before use. Default to the receiver SDK above.

