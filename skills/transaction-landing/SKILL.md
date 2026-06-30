---
name: transaction-landing
description: Land Solana transactions reliably under congestion. Set compute unit limits and priority fees with the Compute Budget program, estimate fees with getRecentPrioritizationFees or the Helius Priority Fee API, send atomic Jito bundles with tips, and confirm with a blockhash-aware retry loop. Use when transactions fail to confirm, get dropped, time out, or need MEV protection / atomic execution.
---

# Transaction Landing on Solana

This skill teaches an agent how to get a Solana transaction *included in a block* reliably — the single most common source of "it works locally but fails in production" bugs on Solana.

Landing a transaction is three separate problems, in order:

1. **Compute budget** — declare how much compute the transaction needs.
2. **Fee pressure** — pay a priority fee (and/or a Jito tip) high enough to win block space during congestion.
3. **Delivery & confirmation** — broadcast the signed transaction and keep rebroadcasting until it confirms or its blockhash expires.

Skipping any one of these causes the classic failures: `Transaction was not confirmed in 30.00 seconds`, `BlockhashNotFound`, `exceeded CUs meter`, or a transaction that simply never appears on-chain.

## Overview

Solana has no mempool in the traditional sense. A transaction either lands in a block while its recent blockhash is valid (~60–90 seconds, 150 slots) or it is dropped silently. During congestion, the current leader picks transactions partly by **priority fee per compute unit**, so a transaction with no priority fee competes poorly and is often dropped.

Two mechanisms influence inclusion:

- **Priority fees** (Compute Budget program) — a per-compute-unit bid paid to the validator. Works through any RPC. Best for normal sends.
- **Jito bundles** — groups of up to 5 transactions that execute **atomically and sequentially**, ordered by a separate off-chain **tip** auction. Best when you need atomicity, all-or-nothing execution, or MEV/sandwich protection.

These are independent. You can use priority fees alone, Jito alone, or both. This skill covers all three layers and a battle-tested **smart send** loop that ties them together.

## Instructions

When asked to send a Solana transaction reliably, or to fix a transaction that is failing to confirm, follow this procedure:

### 1. Add compute budget instructions to every transaction

Add two `ComputeBudgetProgram` instructions as the **first** instructions in the transaction:

- `setComputeUnitLimit({ units })` — the max compute units (CU) the transaction may use. Default is 200,000 per instruction, capped at 1,400,000 per transaction. **Do not leave this at the default.** An accurate limit lowers cost (priority fee = limit × price) and improves scheduling.
- `setComputeUnitPrice({ microLamports })` — the priority fee, denominated in **micro-lamports per compute unit**.

**Always simulate first to size the limit.** Run `connection.simulateTransaction(...)` and read `value.unitsConsumed`, then set the limit to roughly `ceil(unitsConsumed * 1.1)` (a 10% safety margin). See `examples/priority-fees-web3js.ts`.

### 2. Estimate the priority fee — never hardcode it

Pick one source:

- **Native RPC** — `connection.getRecentPrioritizationFees({ lockedWritableAccounts })`. Free, available on every RPC, but coarse. Take a high percentile (e.g. 75th) of the returned fees over the accounts your transaction writes to.
- **Helius Priority Fee API** — `getPriorityFeeEstimate`. Pass the serialized transaction (preferred) or the writable account keys, plus `options: { priorityLevel: "High", recommended: true }`. Returns a single tuned micro-lamport value that blends global and local fee markets. See `examples/helius-priority-fee-estimate.ts`.

Convert intuition to cost: `priority fee (lamports) = computeUnitLimit × microLamportPrice / 1_000_000`. A 200k-CU transaction at 40,000 µLamports/CU costs `200000 × 40000 / 1e6 = 8000` lamports ≈ 0.000008 SOL on top of the 5,000-lamport base fee.

### 3. Decide: priority fee, Jito bundle, or both

Use the decision table:

| Situation | Use |
|---|---|
| Single transaction, just needs to land | Priority fee + smart send loop |
| Multiple transactions that must all succeed or all fail | **Jito bundle** (atomic) |
| MEV / sandwich protection, private inclusion | **Jito bundle** |
| Transaction too big to fit one signature but logically atomic | **Jito bundle** (split across ≤5 txns) |
| Maximum land probability, cost no object | Both: priority fee *and* Jito tip, broadcast to RPC + Jito |

### 4a. For a normal send: run the smart-send loop

Build → simulate → set CU limit → set CU price → sign → broadcast with `maxRetries: 0` and `skipPreflight: true`, then **manually rebroadcast every ~2 seconds** while polling `getSignatureStatuses`, until the transaction confirms or the blockhash expires (`isBlockhashValid` returns false). Letting the RPC manage retries (`maxRetries`) is unreliable under load. See `examples/smart-send-with-retries.ts`.

### 4b. For a Jito bundle

1. Fetch tip accounts (`getTipAccounts`) or use the 8 well-known addresses in `resources/tip-accounts.json`.
2. Choose a tip from the live distribution: GET `/api/v1/bundles/tip_floor` and pick the **50th–75th percentile** (minimum **1,000 lamports**, but the floor is usually far higher during congestion).
3. Add a `SystemProgram.transfer` of the tip to a tip account **in the last transaction of the bundle**. The tip account must **not** be referenced via an Address Lookup Table.
4. Base64-encode each signed transaction (base58 is deprecated/slow) and POST the array to `sendBundle` on a regional block engine endpoint (see `resources/jito-endpoints.md`).
5. Poll `getInflightBundleStatuses` then `getBundleStatuses` for the returned bundle ID. See `examples/jito-bundle.ts`.

### 5. Confirm correctly

Confirm against the blockhash you signed with: `confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed")`, or poll `getSignatureStatuses`. Treat blockhash expiry — not a fixed timeout — as the terminal failure condition. A transaction that "timed out" may still land; always check signature status before retrying with a new blockhash (re-signing creates a *new* signature and risks double execution).

## Examples

All examples are copy-paste ready and live in `examples/`:

- `priority-fees-web3js.ts` — simulate to size the CU limit, attach compute budget instructions, send.
- `helius-priority-fee-estimate.ts` — call `getPriorityFeeEstimate` and apply the result.
- `jito-bundle.ts` — build a 2-transaction atomic bundle with a tip and submit it.
- `smart-send-with-retries.ts` — the full production smart-send loop with manual rebroadcast and blockhash-expiry handling.

**Both SDK generations are covered.** The files above use `@solana/web3.js` v1 (most widely compatible). `examples/kit-v2/` contains the same patterns on the modern `@solana/kit` (web3.js v2) — `priority-fees-kit.ts` and `jito-bundle-kit.ts` — with a README mapping the API differences. Prefer v1 for maximum ecosystem compatibility, v2 for new projects.

Minimal priority-fee skeleton:

```ts
import {
  ComputeBudgetProgram,
  Transaction,
} from "@solana/web3.js";

// 1. Simulate to learn real CU usage, then add a 10% margin.
const sim = await connection.simulateTransaction(tx);
const units = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.1);

// 2. Prepend compute budget instructions (order: limit, then price).
tx.instructions.unshift(
  ComputeBudgetProgram.setComputeUnitLimit({ units }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
);
```

## Guidelines

**DO**

- DO add both `setComputeUnitLimit` and `setComputeUnitPrice` to every transaction you expect to land under load.
- DO simulate to size the CU limit instead of guessing; over-requesting wastes fees and hurts scheduling.
- DO estimate the priority fee dynamically per send; fee markets move minute-to-minute.
- DO use versioned transactions (`VersionedTransaction` + `TransactionMessage.compileToV0Message`) so you can use Address Lookup Tables.
- DO use `skipPreflight: true` with `maxRetries: 0` in the smart-send loop, and handle rebroadcast yourself.
- DO confirm with the exact `blockhash` + `lastValidBlockHeight` the transaction was signed with.
- DO put the Jito tip in the **last** transaction of the bundle, and keep the tip account out of any Lookup Table.

**DON'T**

- DON'T hardcode a priority fee (e.g. `microLamports: 1`); it will be too low during congestion and too high when the network is idle.
- DON'T leave the CU limit at the 200k default for compute-heavy transactions (CPIs, DeFi swaps) — they will hit `exceeded CUs meter`.
- DON'T re-sign with a fresh blockhash before confirming the old signature is dead; you can execute the same action twice.
- DON'T rely on the RPC's internal `maxRetries`; it silently drops transactions under load.
- DON'T assume a priority fee affects Jito bundle ordering — only the **tip** matters inside a bundle's auction.
- DON'T send a Jito tip below 1,000 lamports; the bundle will be rejected.
- DON'T set the CU price so high that `limit × price` drains the fee payer — cap it (Helius labels the 100th percentile `UnsafeMax` for this reason).

## Common Errors

| Error / Symptom | Cause | Fix |
|---|---|---|
| `Transaction was not confirmed in 30.00 seconds` | Blockhash still valid but tx dropped (low/no priority fee, or RPC stopped retrying) | Add/raise priority fee; run the manual rebroadcast loop; confirm by blockhash not timeout |
| `BlockhashNotFound` | Blockhash expired before inclusion, or stale blockhash at sign time | Fetch blockhash with `commitment: "finalized"` right before sending; rebuild and re-sign once expired |
| `Computational budget exceeded` / `exceeded CUs meter` | CU limit too low for the work done | Simulate, read `unitsConsumed`, set limit to `unitsConsumed × 1.1` |
| Transaction lands but does nothing / silent drop under load | No priority fee during congestion | Estimate and attach `setComputeUnitPrice` |
| Jito bundle never lands | Tip too low, tip not in last tx, tip account in a Lookup Table, or wrong region | Raise tip to 50–75th percentile of `tip_floor`; move tip to last tx; remove tip account from ALT |
| `429 Too Many Requests` from Jito | Default 1 req/s/IP/region rate limit | Back off; use a regional endpoint; request a rate-limit increase / use an authenticated UUID |
| Double execution after a "timeout" | Re-signed with a new blockhash while the original still landed | Always check `getSignatureStatuses` before re-signing |

## References

- Solana Docs — How to Add Priority Fees: https://solana.com/developers/guides/advanced/how-to-use-priority-fees
- Solana Docs — Retrying Transactions: https://solana.com/developers/guides/advanced/retry
- Compute Budget program: https://docs.anza.xyz/runtime/zk-token-proof (compute budget) / `@solana/web3.js` `ComputeBudgetProgram`
- Helius — Priority Fee API (`getPriorityFeeEstimate`): https://www.helius.dev/docs/priority-fee-api
- Helius — Sending Transactions / Priority Fees: https://www.helius.dev/docs/sending-transactions/priority-fees
- Jito — Low Latency Transaction Send & Bundles: https://docs.jito.wtf/lowlatencytxnsend/
- Jito — Bundle/Tip API reference: https://docs.jito.wtf/
