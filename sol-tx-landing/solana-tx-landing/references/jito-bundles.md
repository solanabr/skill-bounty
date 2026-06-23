# Jito Bundles for Guaranteed Landing

## When to reach for this
Normal transactions, even well-priced ones, compete in a public, probabilistic auction - a
leader *can* choose to ignore your transaction. Jito bundles give you two things normal
transactions can't:
1. **Atomic, ordered execution** of up to 5 transactions - all land in the given order in the
   same block, or none do.
2. **A tip-based, more direct path to the current leader** via the Jito Block Engine, which
   improves landing odds during congestion versus relying purely on gossip propagation.

Use bundles for: liquidations, arbitrage, NFT mint-at-open sniping, multi-step flows that are
unsafe if only partially executed (e.g. "swap then immediately stake" where the swap landing
without the stake leaves funds in an unwanted state). Don't use them for routine transfers - they add tip cost and Block Engine round-trip latency for no benefit when normal landing odds are
already high.

## How it works
A bundle is a list of fully signed transactions, submitted together to a Jito Block Engine
endpoint (not a normal RPC `sendTransaction` call). At least one transaction in the bundle must
pay a **tip** to a designated Jito tip account - this is separate from, and in addition to,
each transaction's own priority fee.

```ts
// Tip accounts rotate; fetch the current set rather than hardcoding one.
const TIP_ACCOUNTS = [
  "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5",
  // ... Jito publishes the full current list; do not assume this list is exhaustive or stable.
];

const tipIx = SystemProgram.transfer({
  fromPubkey: payer,
  toPubkey: new PublicKey(TIP_ACCOUNTS[Math.floor(Math.random() * TIP_ACCOUNTS.length)]),
  lamports: tipLamports,
});
// Add tipIx to one of your bundle's transactions (commonly the last one).
```

Submit via the Block Engine's `sendBundle` JSON-RPC method (not the regular Solana RPC):
```ts
const resp = await fetch(`${JITO_BLOCK_ENGINE_URL}/api/v1/bundles`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "sendBundle",
    params: [signedTxs.map(tx => bs58.encode(tx.serialize()))],
  }),
});
```

## Sizing the tip
Like priority fees, tips are a real-time market, not a fixed amount:
- Query Jito's tip-floor/stream API for recent tip percentiles rather than hardcoding a value.
- Bias toward a higher percentile (75th+) when landing is time-critical and competitive (e.g.
  you know other bots are bundling the same opportunity).
- A tip of 0 (or near-0) bundles are frequently never included - don't submit a bundle with a
  token tip "just to try it for free."
- Cap your tip the same way you cap priority fees - an unbounded auto-escalating tip loop in a
  competitive arbitrage scenario can burn through capital fast for no guaranteed return (the
  opportunity may not even still exist by the time you land).

## Bundle semantics to get right
- **All-or-nothing, but only for transactions that depend on each other.** If transaction 2 in
  your bundle doesn't actually require transaction 1's effects, you're paying atomicity cost for
  no benefit - just send them as normal transactions.
- **A bundle can fail entirely if any transaction in it would fail simulation** - pre-simulate
  every transaction in the bundle individually before submission; a single bad instruction sinks
  the whole bundle, including the otherwise-valid ones and the tip.
- **Bundles still expire with their blockhash** - same constraints as
  [retry-confirmation.md](references/retry-confirmation.md) apply to every transaction inside.
- **Not every block is produced by a Jito-enabled validator.** Bundle inclusion depends on the
  current leader running Jito-Solana; if the next leader isn't, your bundle simply isn't eligible
  for that slot. Submission tools generally handle retry-across-slots for you, but don't assume a
  bundle submitted once will inevitably reach a Jito-enabled leader instantly.

## Common mistakes
- Submitting a bundle to a regular Solana RPC endpoint instead of a Block Engine endpoint - it
  will be rejected or silently treated as unrelated individual transactions depending on the
  client library.
- Forgetting the tip instruction entirely, or putting it as the *only* economic incentive while
  setting priority fees to zero - both tip and priority fee matter; the tip incentivizes Block
  Engine routing, the priority fee incentivizes the validator's normal block-building auction.
- Bundling unrelated transactions for "efficiency" - if they don't need atomicity/ordering, you've
  only added tip cost and an all-or-nothing failure mode where there didn't need to be one.
