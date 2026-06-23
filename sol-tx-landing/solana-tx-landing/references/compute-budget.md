# Compute Budget Instructions

## Why this matters
Every transaction gets a default CU limit of `200,000 * number_of_instructions`, capped at
1.4M total. Most non-trivial transactions (CPIs into AMMs, token transfers with hooks, anything
touching more than a couple of accounts) either:
- **Run out of CUs** mid-execution (`exceeded CUs meter at BPF instruction`), or
- **Request far more than they use**, which inflates the *priority fee cost* - priority fee is
  `compute_unit_price * compute_unit_limit`, so an oversized limit means overpaying even at a
  correct price-per-CU.

Always set both instructions explicitly. Never ship with implicit defaults for anything beyond a
single SOL transfer.

## The two instructions
```ts
import { ComputeBudgetProgram } from "@solana/web3.js";

const limitIx = ComputeBudgetProgram.setComputeUnitLimit({ units: 250_000 });
const priceIx = ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1_000 });

// Must be the FIRST instructions in the transaction, in this order.
const tx = new Transaction().add(limitIx, priceIx, ...yourInstructions);
```

With `@solana/kit`:
```ts
import { getSetComputeUnitLimitInstruction, getSetComputeUnitPriceInstruction } from "@solana-program/compute-budget";

const limitIx = getSetComputeUnitLimitInstruction({ units: 250_000 });
const priceIx = getSetComputeUnitPriceInstruction({ microLamports: 1_000n });
```

**Order matters.** Compute budget instructions must appear before any instruction that consumes
the budget they configure. Putting them last is a silent no-op for limit purposes in some client
helpers - always place them first.

## Sizing the CU limit correctly
Never hardcode a CU limit from memory or copy one from a similar-looking transaction. Simulate:

```ts
const sim = await connection.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
const used = sim.value.unitsConsumed ?? 200_000;
const limit = Math.ceil(used * 1.1); // 10% headroom for state-dependent branches
```

Headroom guidance:
- **+10%** is enough for most deterministic instruction paths.
- **+20-30%** if the instruction has data-dependent branches (e.g. AMM swap that may need an extra
  tick-array crossing, conditional CPI paths) where simulated state might differ slightly from
  execution-time state.
- Never pad by 2x+ "to be safe" - it directly multiplies your fee cost at a given CU price and
  doesn't actually protect against logic that's simply wrong.

## Common mistakes
- **Setting a flat 1,400,000 (max) limit "to avoid errors."** This is the single most common
  fee-wasting mistake. You pay for the limit you *request*, not the limit you *use*, when using
  priority fees - `cost = price_per_cu * requested_limit` is the budgeted ceiling clients often
  reserve/display, and over-requesting also reduces your transaction's chance of being scheduled
  ahead of others competing for the same per-block CU cap (48M CU/block as of 2025, with
  per-account write limits too).
- **Forgetting per-account CU limits.** Each writable account also has a max CU consumption per
  block (currently 12M). Hot accounts (popular AMM pools, popular mints) can be CU-bottlenecked
  even when the global block isn't full - this shows up as transactions silently not landing
  during a token launch or popular pool's high-traffic window. There's no client-side fix beyond
  retry/backoff and choosing less-contended routes (e.g. a different pool with similar price).
- **Re-using a CU limit across instruction-set changes.** If you add/remove instructions, re-simulate.
  A limit tuned for a 2-instruction transaction will under-budget a 4-instruction one.
