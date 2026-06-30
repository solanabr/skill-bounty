# Priority Fees: How Much to Pay

The CU **price** (micro-lamports/CU) is your bid into the local fee market. Too low and you don't land during contention; too high and you burn money. This file is about estimating it well. Wiring it into the transaction is in [compute-budget.md](compute-budget.md).

## Principle: scope to writable accounts

Because fee markets are **per-account** ([fundamentals.md](fundamentals.md)), the right bid depends on *which accounts your transaction writes to*. A network-wide average misprices you. Every good estimator either takes your serialized transaction (and infers the accounts) or takes an explicit list of writable accounts.

## Option A — Helius `getPriorityFeeEstimate` (recommended default)

A purpose-built RPC method that returns a fee scoped to your transaction's accounts. Pass either the serialized transaction (best — exact account set) or a list of `accountKeys`.

```ts
async function getHeliusPriorityFee(serializedTxBase64: string): Promise<number> {
  const res = await fetch(`https://mainnet.helius-rpc.com/?api-key=${API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "1",
      method: "getPriorityFeeEstimate",
      params: [
        {
          transaction: serializedTxBase64,
          options: {
            recommended: true,           // single sensible estimate
            transactionEncoding: "base64",
            // Alternatives:
            // priorityLevel: "High",    // Min | Low | Medium | High | VeryHigh | UnsafeMax
            // includeAllPriorityFeeLevels: true,  // returns priorityFeeLevels map
            // lookbackSlots: 150,
          },
        },
      ],
    }),
  });
  const json = await res.json();
  // recommended → { result: { priorityFeeEstimate: <microLamports/CU> } }
  return Math.ceil(json.result.priorityFeeEstimate);
}
```

- `recommended: true` → `{ priorityFeeEstimate }` (micro-lamports/CU).
- `includeAllPriorityFeeLevels: true` → `{ priorityFeeLevels: { min, low, medium, high, veryHigh, unsafeMax } }`, so you can pick a level by urgency.
- Pass `accountKeys: [...]` instead of `transaction` if you haven't built the tx yet, but the serialized-tx form is more accurate.

## Option B — Native `getRecentPrioritizationFees` (no third party)

Standard RPC. Returns recent per-slot prioritization fees; you derive a percentile over the slots that touched your writable accounts.

```ts
async function getNativePriorityFee(
  rpc: ReturnType<typeof createSolanaRpc>,
  writableAccounts: Address[],
  percentile = 0.75,
): Promise<bigint> {
  const fees = await rpc.getRecentPrioritizationFees(writableAccounts).send();
  const values = fees
    .map((f) => Number(f.prioritizationFee))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (values.length === 0) return 1n; // no recent contention → minimal bid
  const idx = Math.min(values.length - 1, Math.floor(values.length * percentile));
  return BigInt(Math.ceil(values[idx]));
}
```

Tradeoffs: free and dependency-free, but coarser than a dedicated estimator and only as good as the lookback window. Good for non-competitive flows; pair with Helius/Triton for trading paths.

## Option C — Provider fee APIs

- **Triton** (`getPriorityFeeEstimate`-style endpoints) and **QuickNode** (priority-fee add-on) expose similar account-scoped estimators. Use whichever matches your RPC provider; the integration shape mirrors Option A.

## Dynamic strategy

```
1. Estimate the fee (Helius recommended, or native percentile).
2. Clamp to a sane range: floor (e.g. 1) and a hard ceiling you choose
   (a max you're willing to pay — protects against a runaway "veryHigh").
3. Bid it. If the tx expires unconfirmed (blockhash dead), rebuild and
   step the fee up (e.g. ×1.5) on the retry, still under your ceiling.
4. Log requested-vs-used CU and fee-vs-landing so you can tune.
```

A hard ceiling matters: fee oracles can spike, and `unsafeMax` is named that for a reason. Never let an automated path bid an unbounded fee.

## When native fees stop working

During severe contention on a hot account, even a high native priority fee may not land — the account's fee market has effectively moved into Jito's auction. That's the signal to switch to a **Jito bundle/tip**. → [jito-bundles.md](jito-bundles.md)

## Common Mistakes

- Using a **global** average fee for a tx that writes to a contested account (underbids), or vice versa (overbids).
- Bidding a fee but **forgetting the CU limit** — priority is `price × limit`; with the implicit default the math isn't what you think.
- No **ceiling**, so an oracle spike drains the fee payer.
- Treating the estimate as lamports rather than **micro-lamports/CU**.
