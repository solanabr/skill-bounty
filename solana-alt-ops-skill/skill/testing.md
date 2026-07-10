# ALT testing and release evidence

## Test the lifecycle, not just compilation

A unit test that compiles a v0 message is useful but insufficient. A credible
release package covers the same lifecycle that production will exercise:

| Stage | Required evidence |
| --- | --- |
| Manifest | Validator passes in strict mode; address provenance reviewed. |
| Local | v0 compiler resolves the intended table and preserves signer/account semantics. |
| Devnet | Create or extend, observe a later slot, re-fetch, simulate, and send a canary. |
| Client | Supported wallets can sign; unsupported wallets receive the documented fallback. |
| RPC/indexing | Send, simulate, fetch, and decoder paths all handle version `0`. |
| Rollback | Feature flag can stop new ALT traffic without a table mutation. |
| Retirement | A dry-run explains deactivation state, cooldown dependency, and recipient verification. |

## Exact-message simulation

Every test report should distinguish the following:

```text
instruction list → compileToV0Message(fetchedTable) → serialized message
→ signer map → simulate → send/confirm → fetch/decode
```

If a test compiles using a hand-built address list rather than the fetched table
account, it has not tested the deployed dependency.

## Devnet canary

Use a harmless, idempotent flow where possible. The canary should prove:

1. The table exists on the correct cluster.
2. Newly extended addresses are usable in a later slot.
3. The client selects the intended table version.
4. The wallet signs the v0 message without changing its semantics.
5. The RPC confirms it and the indexer/support decoder resolves loaded keys.

Record table address, table hash/list snapshot, extension slot, simulation slot,
transaction signature, commitment result, and decoded account map.

## Capacity and change regression tests

Maintain fixtures for at least:

- A valid mutable table manifest.
- Duplicate addresses.
- More than 256 addresses.
- A frozen table that incorrectly carries an authority.
- A mutable table missing authority or change control.
- A static/signer address duplicated in the loaded set.

The repository's Node test suite covers the manifest validator. Add application
tests around the actual route/compiler that consumes the table; this skill
cannot infer an application's instruction semantics.
