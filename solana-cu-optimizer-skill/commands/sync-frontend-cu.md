---
description: "Update frontend/client TypeScript code to request the newly optimized Compute Unit limit, saving priority fees."
---

You are ensuring the user's frontend actually benefits from our backend CU optimizations.

## Step 1: Read the baseline
Check `tools/bencher/baseline.md` or `tools/bencher/out/compute_units.md` to find the measured CU for the optimized instruction.

## Step 2: Apply 10% padding
Calculate: `Safe Limit = Math.ceil(Measured_CU * 1.1)`.
(e.g., if it measured at 15,000, safe limit is 16,500).

## Step 3: Find client invocations
Use `grep` or file search tools to find where this instruction is invoked in the user's codebase (look in `app/`, `client/`, or `tests/` directories).
```bash
grep -rn "program.methods.<instruction_name>" .
```

## Step 4: Inject the instruction
Use your code editing tools to apply the pattern defined in `skill/sync-client.md`. 
1. Import `ComputeBudgetProgram` from `@solana/web3.js`
2. Create `ComputeBudgetProgram.setComputeUnitLimit({ units: <Safe Limit> })`
3. Prepend it to the transaction (e.g., using Anchor's `.preInstructions([..])`).

Report to the user exactly which files were modified and how much they will save on priority fees.
