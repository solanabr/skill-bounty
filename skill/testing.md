# Testing oracle-dependent logic

> What to test: [safety-patterns.md](safety-patterns.md) and [attack-vectors.md](attack-vectors.md).
> Generic harness setup: `solana-dev-skill`. This file covers oracle-specific mocking.

## Harness choice

| Harness | Best for | Oracle angle |
|---------|----------|--------------|
| **LiteSVM** | Fast, in-process unit tests | Set arbitrary account data → inject a crafted `PriceUpdateV2` / `PullFeedAccountData`; warp the clock/slot |
| **Mollusk** | Lightweight single-instruction tests | Pass a hand-built oracle account + `Clock` sysvar with chosen values |
| **Surfpool** | Mainnet-fork integration | Use **real** feed accounts at a forked slot; test against production data shapes |

Use LiteSVM/Mollusk to force pathological values deterministically; use Surfpool to confirm against the
real account layout. Delegate harness install/config to `solana-dev-skill`.

## Mocking a price account

Write an oracle account with specific fields, place it at the expected address, then run your instruction:

- **Pyth**: set `price`, `conf`, `exponent`, `publish_time`, `feed_id`, `verification_level`; owned by the receiver program.
- **Switchboard**: set `Decimal` value, sample count, slot, and spread; owned by the Switchboard program.

## Edge-case matrix

| Case | Inject | Expect |
|------|--------|--------|
| Stale price | `publish_time`/slot older than `maximum_age`/`max_staleness` | instruction **reverts** (not "uses anyway") |
| Wide confidence | `conf/price` above your threshold | reverts / pauses |
| Zero / negative price | `price <= 0` | reverts |
| Extreme exponent | very negative/positive `exponent` | correct scaling, no overflow, no silent truncation |
| Feed-id mismatch | account carrying the **wrong** `feed_id`/`hex_id` | reverts (anti-substitution) |
| Wrong owner | account owned by a non-oracle program | reverts |
| Low quorum (SB) | sample count below `min_samples` | reverts |
| Wide spread (SB) | large `std_dev`/`range` vs `mean` | reverts / pauses |
| Same-slot post+consume | post and consume in the same slot | value-extracting action **blocked** |
| Source divergence | Pyth and Switchboard differ beyond bound | reverts / fail-closed |

Each row corresponds to a control in [safety-patterns.md](safety-patterns.md).

## Time / slot control

Staleness is time/slot dependent, so tests must move the clock deterministically:
- LiteSVM/Mollusk: set the `Clock` sysvar (`unix_timestamp`, `slot`) directly to step across the staleness
  boundary — assert pass just under it and revert just over it.
- Drive **both** sides of every threshold (just-fresh vs just-stale, just-narrow vs just-wide conf).

## Manipulation scenario test

Prove the flash-loan defense actually triggers:
1. Post a manipulated update at slot N.
2. Attempt the value-extracting action at slot N (same slot).
3. Assert it is **blocked** (the "≥1 slot old" / multi-block rule from §4).
4. Assert it succeeds only at a later slot with a sane price.

## CU assertions

Track CU on read and post paths so a change in verification approach (e.g. `QuoteVerifier` → cranked
account) is intentional rather than silent. Profile with `/profile-cu`.
