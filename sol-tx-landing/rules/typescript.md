---
globs:
  - "**/*.ts"
  - "**/*.tsx"
exclude:
  - "**/node_modules/**"
  - "**/dist/**"
  - "**/*.d.ts"
---

# TypeScript Standards for Solana Transaction Landing

These rules apply whenever a transaction is built, sized, signed, or sent. They encode the
recipes from [solana-tx-landing/SKILL.md](../solana-tx-landing/SKILL.md) as enforceable patterns.

## Always set compute budget instructions, sized from simulation

```typescript
// BAD - implicit default, or a guessed flat limit
const tx = new Transaction().add(swapIx);

// BAD - "safe" max limit, silently overpays at any given fee price
const tx = new Transaction().add(
  ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
  swapIx
);

// GOOD - sized from a real simulation, with modest headroom
const sim = await connection.simulateTransaction(draftTx, { replaceRecentBlockhash: true });
const limit = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.1);
const tx = new Transaction().add(
  ComputeBudgetProgram.setComputeUnitLimit({ units: limit }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: price }),
  swapIx
);
```

## Always simulate before sizing or sending

```typescript
// BAD - send first, find out about failures on-chain
const sig = await connection.sendTransaction(tx);

// GOOD - simulate, confirm it would succeed, then size and send
const sim = await connection.simulateTransaction(tx, { replaceRecentBlockhash: true });
if (sim.value.err) throw new Error(`Would fail: ${JSON.stringify(sim.value.err)}`);
```

## Always fetch a fresh blockhash immediately before signing

```typescript
// BAD - blockhash fetched earlier in the flow, possibly stale by send time
const { blockhash } = cachedBlockhash;

// GOOD - fetched right before building the final signed transaction
const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
```

## Always bound priority fee / tip with an explicit ceiling before any retry loop

```typescript
// BAD - unbounded escalation
while (!confirmed) {
  fee *= 1.5;
  // resend...
}

// GOOD - explicit, surfaced ceiling
const MAX_PRIORITY_FEE_MICROLAMPORTS = 50_000;
while (!confirmed && attempts < maxAttempts) {
  const fee = Math.min(baseFee * multiplier, MAX_PRIORITY_FEE_MICROLAMPORTS);
  // rebuild with fresh blockhash + this fee, resend
  multiplier *= 1.5;
}
```

## Use `bigint`/`BN`, never `number`, for lamports and microLamports

```typescript
// BAD - JavaScript number loses precision above 2^53 and reads oddly for SOL/lamport math
const microLamports = 1000;
const lamports = 1000000000;

// GOOD
const microLamports = 1_000n;
const lamports = 1_000_000_000n;
// Anchor/BN.js boundary:
import BN from "bn.js";
const amountBN = new BN("1000000000000");
```

## Poll confirmation against `lastValidBlockHeight`, not a fixed timeout

```typescript
// BAD - gives up too early or hangs past the point of no return
await new Promise(r => setTimeout(r, 30_000));
const status = await connection.getSignatureStatus(sig);

// GOOD
const confirmation = await connection.confirmTransaction(
  { signature: sig, blockhash, lastValidBlockHeight },
  "confirmed"
);
if (confirmation.value.err) throw new Error(`Transaction failed: ${confirmation.value.err}`);
```

---

**Remember**: simulate before sizing, size before sending, cap before escalating.
