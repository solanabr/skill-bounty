# Example: Compute Unit Exceeded

## Input

```text
Program consumed 200000 of 200000 compute units
Program failed to complete: exceeded maximum number of instructions allowed
```

## Diagnosis

The transaction reaches the default compute limit before completing. This is not
necessarily a logic bug. It may need optimization, pre-created accounts, or a
compute budget instruction.

## Fix Options

```ts
import { ComputeBudgetProgram } from "@solana/web3.js";

transaction.add(
  ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 5_000 })
);
```

If compute remains high:

- split the transaction,
- remove redundant CPIs,
- pre-create ATAs,
- cache expensive account derivations.

## Verification

Run simulation and check `unitsConsumed` before retrying on mainnet.
