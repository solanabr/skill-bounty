# Compute Budget: Right-Sizing CU Limit & Price

Every production transaction sets two Compute Budget Program instructions: a **CU limit** (so it doesn't fail or overpay) and a **CU price** (the priority fee bid). This file covers getting both numbers right. For *how much* the price should be, see [priority-fees.md](priority-fees.md); this file is about wiring it correctly.

## Rules

1. **Set the CU limit from simulation, not a constant.** Hardcoding 200,000 (or the 1,400,000 max) is the most common cause of both failures and overpayment.
2. **Add ~10% headroom** to the simulated estimate — account state shifts slightly between simulation and execution.
3. **Add the budget instructions first** in the transaction. Order within the budget pair doesn't matter, but they should precede your program instructions. (With Kit you typically `prepend` them.)
4. **Floor the estimate** at a small minimum (e.g. 1,000 CU) so trivial transactions still get a sane budget.

## Kit (@solana/kit) — the standard path

```ts
import {
  appendTransactionMessageInstructions,
  prependTransactionMessageInstructions,
  createTransactionMessage,
  createSolanaRpc,
  getComputeUnitEstimateForTransactionMessageFactory,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
} from "@solana/kit";
import {
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
} from "@solana-program/compute-budget";

const rpc = createSolanaRpc("https://your-rpc-endpoint");

// 1) Build the message WITHOUT the budget instructions first, so the estimate
//    reflects your real instructions.
const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

const baseMessage = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(feePayer, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
  (m) => appendTransactionMessageInstructions(yourInstructions, m),
);

// 2) Estimate compute units by simulating the message.
const getCUEstimate = getComputeUnitEstimateForTransactionMessageFactory({ rpc });
const rawEstimate = await getCUEstimate(baseMessage);

// 3) Floor + 10% headroom.
const computeUnitLimit = Math.max(1000, Math.ceil(rawEstimate * 1.1));

// 4) Choose a CU price (micro-lamports/CU) from your fee oracle.
//    See priority-fees.md. Placeholder here:
const computeUnitPrice = 10_000n;

// 5) Prepend the budget instructions to the final message.
const finalMessage = prependTransactionMessageInstructions(
  [
    getSetComputeUnitLimitInstruction({ units: computeUnitLimit }),
    getSetComputeUnitPriceInstruction({ microLamports: computeUnitPrice }),
  ],
  baseMessage,
);
```

> Note: adding the two budget instructions slightly changes the transaction, but their own CU cost is fixed and negligible, so re-simulating after prepending is unnecessary. Just keep the headroom.

In newer cookbook examples the estimator factory is also exported as `estimateComputeUnitLimitFactory` — both refer to the same simulation-based estimate.

## Legacy (@solana/web3.js v1) — only for existing v1 codebases

```ts
import {
  ComputeBudgetProgram,
  Connection,
  Transaction,
} from "@solana/web3.js";

const connection = new Connection("https://your-rpc-endpoint", "confirmed");

// Simulate to get units consumed, then rebuild with limit + price.
const sim = await connection.simulateTransaction(tx); // versioned or legacy
const used = sim.value.unitsConsumed ?? 200_000;
const limit = Math.max(1000, Math.ceil(used * 1.1));

tx.add(
  ComputeBudgetProgram.setComputeUnitLimit({ units: limit }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 10_000 }),
);
// ...re-sign and send.
```

## Common Mistakes

- **No CU limit set** → tx uses the 200k-per-instruction default; multi-instruction txs hit "exceeded compute budget."
- **CU limit = 1,400,000 "to be safe"** → you pay priority fee on 1.4M units regardless of the ~80k you used. This is the textbook overpayment pattern.
- **Estimating with the budget instructions already attached** → harmless but circular; estimate the real work, then prepend.
- **Forgetting that price is micro-lamports** → setting `microLamports: 10` thinking it's lamports massively underbids.

## Verify

After landing, compare requested CU limit vs `unitsConsumed` from the confirmed transaction's metadata. Consistently requesting far more than you use is the signal to tighten the multiplier. → [checklist.md](checklist.md)
