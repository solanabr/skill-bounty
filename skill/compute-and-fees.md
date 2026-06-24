# Compute, Priority Fees, And Submission Failures

Not every failed transaction is a program bug. Some are resource or network
submission failures.

## Compute Unit Exhaustion

Symptoms:

- `ComputationalBudgetExceeded`
- `exceeded maximum number of instructions allowed`
- logs stop after high compute consumption
- failure disappears when instruction set is split

Checks:

- Inspect `computeUnitsConsumed` from simulation.
- Identify loops, large account reallocations, many CPIs, or repeated PDA/token
  lookups.
- Check if compute budget instructions are present and ordered before heavy
  instructions.

Fix options:

- Add `ComputeBudgetProgram.setComputeUnitLimit`.
- Optimize account scans or remove redundant CPIs.
- Split work into multiple transactions.
- Pre-create ATAs/accounts outside the critical transaction.

## Priority Fee / Landing Problems

Symptoms:

- transaction simulates successfully but does not land
- `TransactionExpiredBlockheightExceededError`
- repeated `blockhash not found`
- stale blockhash in logs or client retry path

Checks:

- Confirm blockhash is fetched close to signing.
- Confirm the same signed transaction is not retried past expiration.
- Check priority fee strategy under congestion.
- Verify RPC endpoint health.

Fix options:

- Refresh blockhash and re-sign before retry.
- Add `setComputeUnitPrice` based on recent prioritization fees.
- Use `sendAndConfirmTransaction` or explicit confirmation with latest
  blockhash/last valid block height.
- Avoid parallel retries that reuse expired signatures.

## Simulation Before Retry

Always recommend simulation first when root cause is unknown:

```ts
const sim = await connection.simulateTransaction(transaction, {
  sigVerify: false,
  replaceRecentBlockhash: true,
});
console.log(sim.value.err, sim.value.logs);
```

For versioned transactions, simulate the exact compiled message and address
lookup tables when possible.

## User-Facing Explanation

For non-engineers:

```text
The transaction did not fail because the wallet rejected it. It ran out of
execution budget on-chain. The fix is to either request more compute budget or
split the work into smaller transactions, then simulate before retrying.
```
