# Syncing Compute Limits to the Client (TypeScript)

When you successfully reduce the compute units of a Solana instruction using Mollusk, you MUST update the user's client-side code (TypeScript/React/Tests) so they actually benefit from the reduced priority fees.

## The Workflow

1. **Find the invocation:** Use your directory search tools to find where the optimized instruction is called in the user's workspace (e.g., look in `app/`, `client/`, or `tests/` directories for `.ts` or `.tsx` files). Look for Anchor RPC calls like `program.methods.myInstruction(...)`.
2. **Calculate the new limit:** Take the new Mollusk-measured CU and add a 10% safety buffer. (e.g., if measured at 15,000 CU, the safe limit is 16,500 CU).
3. **Inject the ComputeBudget instruction:** Edit the user's TypeScript file to prepend a `ComputeBudgetProgram.setComputeUnitLimit` instruction to the transaction.

## Code Example (Anchor)

If the user currently has:
```typescript
const tx = await program.methods.optimizedInstruction(args)
  .accounts({ ... })
  .rpc();
```

You should edit their code to become:
```typescript
import { ComputeBudgetProgram } from "@solana/web3.js";

const modifyComputeUnits = ComputeBudgetProgram.setComputeUnitLimit({ 
  units: 16500 // Sourced from Mollusk benchmark + 10% padding
});

const tx = await program.methods.optimizedInstruction(args)
  .accounts({ ... })
  .preInstructions([modifyComputeUnits]) // Inject the limit here
  .rpc();
```

## Why this is critical
If the limit is not explicitly set, Solana defaults to 200,000 CU per instruction, or 1,400,000 max. When users pay priority fees (e.g. 100 microlamports per CU), they pay based on the *requested limit*, not the actual usage. Lowering this limit safely saves the user money.
