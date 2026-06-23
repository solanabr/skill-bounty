# Worked example: landing a Jupiter swap reliably

This isn't a new protocol skill - Jupiter already has an excellent one
([jup-ag/agent-skills](https://github.com/jup-ag/agent-skills)). This is a worked example of
**this** skill's value sitting on top of any protocol integration: Jupiter's own swap API already
hands you most of what you need for reliable landing, but it's common to ignore it. Verified
against the real `lite-api.jup.ag` endpoints (no funds spent - `quote` and the unsigned `swap`
build are both read-only).

## What Jupiter already gives you

A real `/swap/v1/swap` response (verified live) looks like this:

```json
{
  "swapTransaction": "AQAAAA...",
  "lastValidBlockHeight": 405433216,
  "prioritizationFeeLamports": 99999,
  "computeUnitLimit": 1400000,
  "prioritizationType": {
    "computeBudget": { "microLamports": 71428, "estimatedMicroLamports": 298594 }
  }
}
```

Jupiter is **already doing CU/fee estimation for you**. The mistakes this skill exists to prevent
happen *after* this response, not before it:

1. **Ignoring `lastValidBlockHeight`** and polling confirmation with a fixed timeout anyway - see
   [retry-confirmation.md](../solana-tx-landing/references/retry-confirmation.md). Jupiter handed you the
   exact number needed for correct bounded polling; use it.
2. **Trusting `prioritizationFeeLamports` unconditionally** - it's Jupiter's estimate, not your
   policy. Apply your own ceiling on top of it the same way
   [priority-fees.md](../solana-tx-landing/references/priority-fees.md) describes, especially for
   high-frequency or automated swap flows where an estimate spike shouldn't translate directly
   into unbounded spend.
3. **Re-simulating instead of trusting blind** - `computeUnitLimit: 1400000` here is the *request*
   ceiling Jupiter set, not a measured value for your specific account state at send time.
   Simulating immediately before sending (see [simulation.md](../solana-tx-landing/references/simulation.md))
   catches state that changed between quote and send (price moved, a route's liquidity changed).

## Wiring it together

```typescript
import { Connection, VersionedTransaction } from "@solana/web3.js";

const MAX_PRIORITY_FEE_LAMPORTS = 200_000; // your policy ceiling, see priority-fees.md

async function getJupiterSwapTx(quoteResponse: unknown, userPublicKey: string) {
  const res = await fetch("https://lite-api.jup.ag/swap/v1/swap", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quoteResponse, userPublicKey }),
  });
  return res.json() as Promise<{
    swapTransaction: string;
    lastValidBlockHeight: number;
    prioritizationFeeLamports: number;
  }>;
}

async function landJupiterSwap(connection: Connection, quoteResponse: unknown, userPublicKey: string, signer: { sign: (tx: VersionedTransaction) => void }) {
  const { swapTransaction, lastValidBlockHeight, prioritizationFeeLamports } =
    await getJupiterSwapTx(quoteResponse, userPublicKey);

  // Apply OUR ceiling on top of Jupiter's estimate - don't trust it unconditionally.
  if (prioritizationFeeLamports > MAX_PRIORITY_FEE_LAMPORTS) {
    throw new Error(
      `Jupiter's fee estimate (${prioritizationFeeLamports}) exceeds our ceiling (${MAX_PRIORITY_FEE_LAMPORTS}) - ` +
        `re-quote, or confirm this is an intentionally time-sensitive swap before raising the ceiling.`
    );
  }

  const tx = VersionedTransaction.deserialize(Buffer.from(swapTransaction, "base64"));

  // Re-simulate immediately before sending - state may have shifted since the quote was built.
  const sim = await connection.simulateTransaction(tx, { replaceRecentBlockhash: true });
  if (sim.value.err) throw new Error(`Would fail: ${JSON.stringify(sim.value.err)}`);

  signer.sign(tx);
  const signature = await connection.sendTransaction(tx, { skipPreflight: true, maxRetries: 0 });

  // Use Jupiter's OWN lastValidBlockHeight for correct bounded confirmation - don't guess.
  const confirmation = await connection.confirmTransaction(
    { signature, blockhash: tx.message.recentBlockhash, lastValidBlockHeight },
    "confirmed"
  );
  if (confirmation.value.err) throw new Error(`Swap failed on-chain: ${confirmation.value.err}`);

  return signature;
}
```

## When to go further

For a routine swap, this is enough. If the swap is part of a larger atomic flow (e.g. "swap then
immediately deposit the output into a vault, both must happen or neither should"), that's no
longer a single-transaction landing problem - see
[jito-bundles.md](../solana-tx-landing/references/jito-bundles.md) and
[agents/bundle-engineer.md](../agents/bundle-engineer.md) for atomic multi-transaction ordering
instead of trying to force it through retry logic on two independent sends.
