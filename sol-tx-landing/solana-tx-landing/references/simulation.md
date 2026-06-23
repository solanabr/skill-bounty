# Simulation-Driven Preflight

## Why simulate before every send
`simulateTransaction` runs your exact transaction against current (or specified) chain state
without spending fees or risking a partial on-chain effect. It's the only reliable way to get:
- **Real CU consumption** for sizing the compute unit limit (see [compute-budget.md](compute-budget.md))
- **The actual program error** (with logs) before paying to discover it on-chain
- **Confidence the transaction is still valid** against current account state, right before send

Skipping simulation and "just sending it" means your first signal of a logic bug is a failed,
fee-consuming on-chain transaction - and for anything with CU/fee tuning, you're flying blind on
sizing.

## Basic usage
```ts
const sim = await connection.simulateTransaction(tx, {
  sigVerify: false,        // don't require real signatures for a dry run
  replaceRecentBlockhash: true, // simulate against the current blockhash regardless of what's in tx
  commitment: "processed",
});

if (sim.value.err) {
  console.error("Simulation failed:", sim.value.err, sim.value.logs);
  throw new Error("Would fail on-chain - aborting send");
}

const unitsConsumed = sim.value.unitsConsumed;
```

For a `VersionedTransaction`, the call signature is the same; just ensure the message was
compiled with placeholder/no signatures if `sigVerify: false`.

## Simulating against specific accounts
You can override specific account states in the simulation (e.g. to test against a hypothetical
balance) using `accounts: { addresses, encoding }` in the request - useful for "what would happen
if this account had X lamports/data" without needing that state to exist for real. Most useful in
testing/dev tooling rather than production preflight, where you want simulation against *actual*
current state.

## What simulation does NOT catch
- **Race conditions against other transactions landing first.** Simulation runs against a single
  snapshot of state; if a competing transaction changes the same account between your simulation
  and your real send, execution can still fail or behave differently (e.g. AMM price moved,
  liquidity changed, an account closed).
- **Blockhash expiry.** Simulation success says nothing about whether you'll get the real
  transaction landed before `lastValidBlockHeight` - that's a submission/confirmation concern, see
  [retry-confirmation.md](retry-confirmation.md).
- **Per-account or per-block CU congestion at send time.** Simulation computes CU consumption
  assuming your transaction runs in isolation; it doesn't predict whether a hot account's
  per-block CU cap will be exhausted by other traffic when you actually submit.

## Recommended pattern: simulate, size, then send
```ts
async function buildSizedTransaction(connection, baseInstructions, payer) {
  // 1. Build with a generous placeholder CU limit just so simulation can run
  const draftIxs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ...baseInstructions,
  ];
  const draftTx = buildV0Tx(draftIxs, payer);

  const sim = await connection.simulateTransaction(draftTx, { replaceRecentBlockhash: true });
  if (sim.value.err) throw new Error(`Would fail: ${JSON.stringify(sim.value.err)}`);

  const limit = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.1);
  const price = await estimatePriorityFee(connection, baseInstructions); // see priority-fees.md

  // 2. Rebuild with the real, sized compute budget instructions
  const finalIxs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: limit }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: price }),
    ...baseInstructions,
  ];
  return buildV0Tx(finalIxs, payer); // sign + send this one, with a FRESH blockhash at send time
}
```

Note the two-pass structure: simulate with a placeholder budget to discover real usage, then
rebuild with the sized budget and (critically) a fresh blockhash fetched right before the actual
send - don't reuse the simulation-time blockhash for the real transaction if any meaningful time
has passed.
