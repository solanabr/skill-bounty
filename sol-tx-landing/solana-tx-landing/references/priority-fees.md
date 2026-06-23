# Priority Fee Estimation

## Why a flat fee is wrong
A static `microLamports` constant (e.g. "always pay 1000") is wrong in both directions:
- **Too low** during congestion → transaction loses the auction for block space, sits unconfirmed,
  eventually expires when its blockhash ages out.
- **Too high** during quiet periods → you overpay every single transaction for years.

Priority fees are a real-time auction over the *specific accounts* your transaction writes to - not a global number. A transaction touching an idle account can be cheap even while a popular
pool's accounts are expensive.

## Estimating fees from the network
Use `getRecentPrioritizationFees`, scoped to the accounts you're actually writing to:

```ts
const fees = await connection.getRecentPrioritizationFees({
  lockedWritableAccounts: writableAccountPubkeys, // the accounts YOUR tx writes to
});
// fees: { slot, prioritizationFee }[] for the last ~150 slots touching these accounts
```

Strategy:
1. Take the last ~20-50 slots of results.
2. Use a percentile, not the max or the mean - **median or 75th percentile** is a reasonable
   default. Mean is skewed by outlier spikes; max overpays for noise.
3. For time-sensitive operations (liquidations, sniping), bias toward the 90th+ percentile.
4. For routine, non-urgent operations, the 50th percentile (median) is usually enough to land
   within a few slots.

```ts
function estimateFee(fees: { prioritizationFee: number }[], percentile = 0.5): number {
  const sorted = fees.map(f => f.prioritizationFee).sort((a, b) => a - b);
  const idx = Math.floor(sorted.length * percentile);
  return sorted[idx] ?? 0;
}
```

## RPC-provider fee APIs
Several RPC providers expose pre-computed percentile estimates so you don't have to compute them
yourself - prefer these when available, since they often incorporate more signal (mempool-wide
data, not just confirmed-slot history):
- Helius: `getPriorityFeeEstimate` (supports per-transaction estimation, including
  `recommended: true` mode and explicit percentile selection)
- Triton/QuickNode: similar priority-fee-API offerings - check the specific provider's docs for
  the exact method name before assuming `getRecentPrioritizationFees` is your only option.

When a provider-specific API is available, prefer it over the raw RPC method - it's typically
more accurate and saves a round-trip of your own percentile math.

## Setting a ceiling
Always cap the fee you're willing to pay, independent of how the estimate is produced:

```ts
const MAX_PRIORITY_FEE_MICROLAMPORTS = 50_000; // e.g. ~$0.005 per 100k CU at a given SOL price
const fee = Math.min(estimateFee(recentFees, 0.75), MAX_PRIORITY_FEE_MICROLAMPORTS);
```

Surface this cap to the user/caller - silently paying an unbounded fee during a congestion spike
is a real way to burn a wallet's balance on a single stuck retry loop.

## Escalating on retry
If a transaction hasn't landed after N seconds/slots and you're rebuilding it (see
[retry-confirmation.md](references/retry-confirmation.md)), increase the fee - don't resend the
same priced transaction expecting a different result:

```ts
let multiplier = 1;
while (!confirmed && attempts < maxAttempts) {
  const fee = Math.min(baseFee * multiplier, MAX_PRIORITY_FEE_MICROLAMPORTS);
  // rebuild with fresh blockhash + new fee, resend
  multiplier *= 1.5;
}
```

## Common mistakes
- Estimating fees from *global* recent fees instead of the specific accounts you write to - this
  systematically over- or under-prices depending on whether your accounts are hotter or colder
  than the network average.
- Computing the estimate once at startup and reusing it for hours - fee markets move within
  single-digit seconds during volatile periods.
- Confusing the **base fee** (5000 lamports/signature, fixed) with the **priority fee**
  (`microLamports * compute_units`, variable) - they're additive and serve different purposes;
  only the priority fee is what you're optimizing here.
