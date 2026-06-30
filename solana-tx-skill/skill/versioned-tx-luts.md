# Versioned Transactions & Address Lookup Tables

Reach here when a transaction is **too large** — "transaction too large" errors, or a tx that touches many accounts (a multi-hop swap, a basket order). The fix is a **v0 (versioned) transaction** plus an **Address Lookup Table (ALT/LUT)**.

## Size limit

A Solana transaction must fit in **1,232 bytes**. Each account address is 32 bytes, so account-heavy transactions blow the budget fast. ALTs let you reference accounts by a 1-byte index into an on-chain table instead of embedding the full 32-byte key.

## Use v0 by default

In Kit, `createTransactionMessage({ version: 0 })` is the modern default and is required to attach ALTs. `version: "legacy"` exists only for compatibility; new code uses `0`.

```ts
const message = pipe(
  createTransactionMessage({ version: 0 }),   // v0 = supports ALTs
  (m) => setTransactionMessageFeePayerSigner(feePayer, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
  (m) => appendTransactionMessageInstructions(instructions, m),
);
```

## When you need an ALT

- A transaction that references **more accounts than fit** in 1,232 bytes.
- Repeated transactions to the **same set of accounts** (a market maker hitting the same pools) — create the ALT once, reuse it across many txs to shrink each one.

Many protocols (Jupiter, large DEX aggregators) **return ALTs in their swap/route responses** — use the ones they give you rather than building your own.

## Creating and using an ALT (concept + Kit)

ALTs come from the Address Lookup Table program. Lifecycle: **create** the table → **extend** it with addresses → wait for it to **warm up** (one slot) → reference it when compiling the message.

```ts
import { compileTransaction } from "@solana/kit";
// Kit exposes lookup-table helpers; the shape:
//  1) create table, 2) extend with addresses, 3) fetch the table account,
//  4) pass the loaded ALT(s) when compiling so addresses resolve to indexes.
//
// Pseudocode for the compile step:
const compiled = compileTransaction(signedMessageWith, { addressesByLookupTableAddress });
```

Practical notes:

- An ALT must be **active** (one slot old) before a transaction can use it. A freshly created ALT used in the same slot fails.
- **Don't put Jito tip accounts in an ALT** — they must be referenced directly. ([jito-bundles.md](jito-bundles.md))
- ALT accounts cost rent; reuse them, don't create one per transaction.
- ALTs reduce size, not compute. CU budgeting is independent. ([compute-budget.md](compute-budget.md))

## Common Mistakes

- Using `version: "legacy"` and then trying to attach an ALT → not supported; use `version: 0`.
- Creating an ALT and using it in the same slot → not yet active.
- Building your own ALT when the protocol already returned one → wasted rent and a slower path.
- Assuming ALTs help with CU/fees → they only help with byte size.
