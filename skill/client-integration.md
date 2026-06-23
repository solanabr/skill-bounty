# Client integration — fetching & posting prices from TypeScript

> Safety rules: [safety-patterns.md](safety-patterns.md). Provider APIs: [pyth.md](pyth.md) /
> [switchboard.md](switchboard.md). web3.js→kit migration: `solana-dev-skill` (`/migrate-web3`).

Default client: `@solana/kit` (web3.js v2). Legacy `@solana/web3.js` v1 only for existing code.

## Pyth — post then consume

Because Pyth is a pull oracle, the price must be posted before (or in the same tx as) your consume
instruction.

```
1. Fetch the latest signed update for your feed ID(s) from Hermes (hermes.pyth.network).
2. Build the post instruction(s) with @pythnetwork/pyth-solana-receiver.
3. Choose an account strategy:
   - Ephemeral: create + post + consume + close in ONE transaction. Cheapest, atomic, no shared state.
   - Persisted: a keeper refreshes a long-lived PriceUpdateV2; many readers share it.
4. Order matters: the consume instruction comes AFTER the post in the same tx (ephemeral).
5. Close ephemeral update accounts to reclaim rent.
```

`@pythnetwork/pyth-solana-receiver` builds the post + close instructions; wire into a `@solana/kit`
transaction. Atomic post+consume avoids the race where an update lands but your consume fails.
Fee payer covers signature-verification CU and (for persisted accounts) rent.

## Switchboard — submit quote then verify

```
1. Use @switchboard-xyz/on-demand to fetch signed oracle results for your feed(s).
2. Build the submit/update instruction set — it requires the SlotHashes and Instructions sysvars.
3. Your consume instruction verifies via QuoteVerifier (or reads a cranked PullFeedAccountData).
4. Submit as one transaction so the quote is provably fresh at consume time.
```

The `QuoteVerifier` on-chain path (see [switchboard.md](switchboard.md)) expects the verify instruction to
sit at a known index and the sysvars to be present — the client builds the tx to match.

## Read-only client reads

When reading off-chain (UI, risk engine, bot), apply the same gates from [safety-patterns.md](safety-patterns.md):

- Check `publishTime` / slot age; reject stale.
- Check confidence; refuse to act when wide.
- Use `bigint` / fixed-point for price × amount × decimals — never native JS `number`.
- Off-chain reads are not the trust boundary; the on-chain program must re-check anything that moves value.

## Keeper / crank design

- **Who posts** — keeper service, or push cost onto the user with ephemeral accounts.
- **Cadence** — tighter than on-chain `maximum_age`/`max_staleness`; a missed post degrades to fail-closed.
- **Cost** — CU + signature verification per post; persisted accounts also pay rent.
- **Races** — the on-chain staleness gate is the backstop; posting twice is wasteful but not unsafe.
- **Retries** — failed posts are the real risk, not duplicate posts.
