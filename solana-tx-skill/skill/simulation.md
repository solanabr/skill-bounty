# Simulation: Validate Before You Spend

Simulating a transaction does two jobs at once: it gives you the **CU estimate** ([compute-budget.md](compute-budget.md)) and it **surfaces program errors before you pay a fee**. Any non-trivial send path simulates first.

## What simulation returns

- `unitsConsumed` — actual CU used → feed into your CU limit.
- `err` — non-null means the transaction would fail. Decode it (below) and stop; don't broadcast.
- `logs` — program log lines, including `Program log:` messages and the failing instruction.
- `returnData` — any program return data.

## Kit

The `getComputeUnitEstimateForTransactionMessageFactory` helper simulates under the hood for the CU number. For full simulation output (logs, err), call the RPC directly:

```ts
const sim = await rpc
  .simulateTransaction(getBase64EncodedWireTransaction(signedTx), {
    encoding: "base64",
    replaceRecentBlockhash: true,  // don't fail just because the blockhash drifted
    sigVerify: false,              // skip signature checks for a pure dry-run
    commitment: "confirmed",
  })
  .send();

if (sim.value.err) {
  console.error("Would fail:", sim.value.err);
  console.error(sim.value.logs);
  throw new Error("Simulation failed — not broadcasting.");
}
```

### `replaceRecentBlockhash` vs `sigVerify`

- `replaceRecentBlockhash: true` — the node swaps in a valid recent blockhash for the sim, so you can simulate an unsigned/early-built message without a "blockhash not found" false negative. Great for the CU-estimation pass.
- `sigVerify: true` — verifies signatures; requires a fully signed tx and a real blockhash. Use it as a final pre-flight on the actual signed bytes. The two are mutually exclusive in practice (you replace the blockhash *or* you verify the real one).

## Decoding errors

| Error shape | Meaning | Action |
|-------------|---------|--------|
| `{ InstructionError: [i, { Custom: n }] }` | Program at instruction `i` returned custom code `n` | Map `n` to the program's error enum (Anchor: code − 6000 = enum index; or read the IDL `errors`) |
| `{ InstructionError: [i, "ComputeBudgetExceeded"] }` | CU limit too low | Raise the limit ([compute-budget.md](compute-budget.md)) |
| `InsufficientFundsForRent` / `...ForFee` | Payer lacks SOL | Fund the fee payer |
| `BlockhashNotFound` | Blockhash stale at send | Transient — rebuild ([sending-and-confirming.md](sending-and-confirming.md)) |
| `AccountInUse` / hot account | Write contention | Higher fee or Jito ([jito-bundles.md](jito-bundles.md)) |

For decoding custom program error codes against an IDL or source, hand off to solana-dev → [security.md](https://github.com/solana-foundation/solana-dev-skill/blob/main/skill/references/security.md) and the program's IDL.

## When to simulate

- **Always** for any path that sets a CU limit (you need `unitsConsumed`).
- **Always** before `skipPreflight: true` — skipping preflight is only safe because *you* already validated.
- **Not** strictly needed for a trivial, fixed SOL transfer with a known CU cost, but cheap insurance.

## Common Mistakes

- Simulating with a stale blockhash and treating `BlockhashNotFound` as a real failure → use `replaceRecentBlockhash: true`.
- Ignoring `logs` when `err` is set → the logs name the failing instruction and reason.
- Simulating, then changing the instructions, then sending the *unchanged* old estimate → re-simulate if the instruction set changed materially.
