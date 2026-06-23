---
name: add-price-feed
description: Scaffold a correct, safety-checked price read for a given asset, provider (pyth|switchboard), and layer (anchor|pinocchio|client) — including staleness + confidence gating, exponent scaling, account/feed-id validation, and a fail-closed test.
---

# /add-price-feed

Scaffold a safe price read. Parse `$ARGUMENTS` as: `<asset> <pyth|switchboard> <anchor|pinocchio|client>`
(e.g. `SOL/USD pyth anchor`). Ask for any missing argument.

## Steps

1. Load `safety-patterns.md`, the provider file (`pyth.md` / `switchboard.md`), and the layer file
   (`onchain-rust.md` / `client-integration.md`).
2. **Resolve the feed identifier from the live registry** (see `resources.md`) — the Pyth feed ID or
   Switchboard feed/queue pubkey. Never use a hardcoded value from memory; confirm the network (mainnet/devnet).
3. Generate the price read using `oracle-integration-engineer`:
   - Staleness-enforcing getter (`get_price_no_older_than` / `get_value(..)`).
   - Confidence gate + conservative valuation (lower bound for assets, upper for debt).
   - Checked exponent / `Decimal` scaling reconciled with token decimals.
   - Account owner + feed-id/hex-id validation.
   - A test that injects a stale and a wide-confidence price and asserts the read reverts.
4. Print the Oracle Safety Checklist, ticked.

## Rules

- Fail-closed: reject bad prices; never default or reuse a last-known value.
- Verify SDK versions in `resources.md` before emitting code.
