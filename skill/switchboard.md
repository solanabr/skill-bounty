# Switchboard — On-Demand oracle on Solana

> Safety rules: [safety-patterns.md](safety-patterns.md).
> Versions, module paths, queue/feed pubkeys: [resources.md](resources.md).

**Stack:** `switchboard-on-demand` **v0.13.0** (on-chain consumer), `@switchboard-xyz/on-demand` (client).

Switchboard On-Demand is a **pull** oracle: oracles in a **queue** produce signed results off-chain; you
pull them and submit them on-chain in (or alongside) your transaction. Like Pyth, freshness is your
responsibility — apply the staleness gate from [safety-patterns.md](safety-patterns.md).

## Two consumption models — pick one

| Model | Use when | Type |
|-------|----------|------|
| **Account model** | You consume an **existing** pull-feed account that a crank keeps fresh | `PullFeedAccountData` |
| **Quote model** | You **verify a freshly-submitted** quote inside your instruction (newer, recommended for new code) | `QuoteVerifier` → `OracleQuote` |

Module paths (v0.13.0):
- `switchboard_on_demand::on_demand::accounts::pull_feed::PullFeedAccountData`
- `switchboard_on_demand::on_demand::oracle_quote::quote_verifier::QuoteVerifier`
- `switchboard_on_demand::on_demand::oracle_quote::quote::OracleQuote`

## Account model — `PullFeedAccountData`

Parse an existing feed account and read its aggregated value. Switchboard returns the **median** across
the oracle quorum as a fixed-point `Decimal`.

```rust
use switchboard_on_demand::on_demand::accounts::pull_feed::PullFeedAccountData;

let feed = PullFeedAccountData::parse(feed_account_info.try_borrow_data()?)?;

let value /* Decimal */ = feed.get_value(
    clock_slot,
    max_staleness,
    min_samples,
    true,
)?;

// or: let value = feed.value(clock_slot)?;
```

**Quality / divergence signals** (use with [safety-patterns.md](safety-patterns.md) §2 and §5):
`feed.std_dev()`, `feed.mean()`, `feed.range()`, `feed.min_value()`, `feed.max_value()` (each
`Option<Decimal>`), and `feed.valid_samples(clock_slot)`. Gate on spread (`std_dev`/`range` vs `mean`) so
a single divergent oracle can't drag the result.

> Spelling note: the crate's validity helper is `is_result_vaild(clock_slot)` — that misspelling is the
> real method name in v0.13.0. Copy it verbatim; don't "correct" it or the code won't compile.

## Quote model — `QuoteVerifier`

Verify a quote that the client submitted in the same transaction. This is the **recommended path for new
code** because the price is provably fresh (verified in-instruction) rather than relying on a separately
cranked account.

```rust
use switchboard_on_demand::on_demand::oracle_quote::quote_verifier::QuoteVerifier;

let quote /* OracleQuote */ = QuoteVerifier::new()
    .queue(&queue_account)
    .slothash_sysvar(&slothash_sysvar)
    .ix_sysvar(&instructions_sysvar)
    .clock_slot(clock_slot)
    .max_age(150)
    .verify_instruction_at(0)?;

for feed in quote.feeds() {
    let id = feed.hex_id();
    let value = feed.value();
}
```

> The exact builder finalizer (`verify_instruction_at` vs an account-based variant) and the sysvar setters
> are version-sensitive — confirm against the v0.13.0 docs in [resources.md](resources.md). The required
> **SlotHashes** and **Instructions** sysvars must be passed as accounts to your instruction.

Always check `feed.hex_id()` against the **expected** feed (anti-substitution, [safety-patterns.md](safety-patterns.md) §1/identity).

## `Decimal`, not int+expo

Unlike Pyth's `i64` mantissa + `i32` exponent, Switchboard hands you a fixed-point `Decimal`
(`PRECISION`-scaled). When mixing with SPL token `decimals` or comparing against a Pyth price, convert
both into **one** internal fixed-point representation deliberately — see [safety-patterns.md](safety-patterns.md) §3.
Don't compare a Switchboard `Decimal` against a raw Pyth mantissa.

## Queues, quorum, streaming

- A **queue** defines the set of oracles and trust assumptions. Pin the specific queue pubkey for your
  network (mainnet vs devnet) — verify in [resources.md](resources.md).
- `min_samples` / `min_responses` is your **quorum**: how many oracles must agree. Higher = harder to
  manipulate, more expensive to crank.
- Switchboard's streaming product (historically "Surge") and the precise bundle/quote submission API are
  evolving — **verify current product names and the client API** in [resources.md](resources.md) rather
  than assuming. The `QuoteVerifier` path above is the documented on-chain verification flow in v0.13.0.

## Posting (client side)

Fetch signed oracle results, build the submit/verify instruction set with SlotHashes + Instructions
sysvars, then include your consume instruction in the same transaction. See [client-integration.md](client-integration.md).
