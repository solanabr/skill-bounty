# Retry & Confirmation Strategy

## The core constraint: blockhash expiry
Every transaction embeds a `recentBlockhash`. That blockhash is valid for **~150 blocks
(~60-90 seconds)** from when it was *produced*, not from when you fetched it. Once the chain
advances past the blockhash's `lastValidBlockHeight`, the transaction can **never** land - no
amount of resending will help. Most "my transaction is stuck" reports are actually this: the
client kept resending a transaction that became permanently unlandable seconds ago.

```ts
const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
```

Fetch this **immediately before** building/sending - not minutes earlier, not reused from a
previous attempt.

## A correct confirmation loop
Don't use a fixed `setTimeout`-based "wait N seconds then check once" pattern. Poll against the
blockhash's actual validity window:

```ts
async function sendAndConfirm(connection, tx, signers) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  tx.message.recentBlockhash = blockhash; // or rebuild the v0 message with this blockhash
  tx.sign(signers);

  const sig = await connection.sendTransaction(tx, { skipPreflight: true, maxRetries: 0 });
  // skipPreflight + maxRetries:0 because WE are driving retries below, not the RPC node's
  // internal resend loop, which doesn't know about our fee-escalation strategy.

  const confirmation = await connection.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    "confirmed"
  );

  if (confirmation.value.err) throw new Error(`Transaction failed: ${confirmation.value.err}`);
  return sig;
}
```

`confirmTransaction` with a `lastValidBlockHeight` argument polls until either the signature is
seen or the chain height passes the expiry point - it won't hang forever, and won't give up early.

## Resubmission: same signed tx vs. rebuild
Two different retry strategies, don't conflate them:

1. **Resend the identical signed transaction** to multiple RPC endpoints / leaders while its
   blockhash is still valid. Safe and idempotent - only one copy can ever land, duplicates are
   no-ops. Good for "the first RPC node might have dropped it silently."
   ```ts
   await Promise.allSettled(rpcEndpoints.map(rpc => rpc.sendTransaction(tx, opts)));
   ```
2. **Rebuild with a new blockhash and a higher priority fee** once you've concluded the old one
   genuinely isn't landing (e.g. you're within a few blocks of `lastValidBlockHeight` with no
   confirmation). This is a *new* transaction with a new signature - the old one is now dead.
   See [priority-fees.md](references/priority-fees.md#escalating-on-retry) for the fee escalation
   pattern.

Never do both at once against the *same* logical transfer without tracking which signature is
which - you can end up unsure which of two now-pending transactions might land, and if your
application logic isn't idempotent on the *intent* (not just the signature), you risk double
execution if both somehow land (e.g. if you rebuilt because of a false "it's stuck" read, not
because it actually expired).

## Durable nonces
For transactions that must remain valid far longer than ~90 seconds - offline/cold-storage
signing, scheduled execution, multisig flows where collecting signatures takes a while - use a
**durable nonce account** instead of a recent blockhash. A nonce account holds a value that acts
like a blockhash but only advances when explicitly "advanced" by an `AdvanceNonceAccount`
instruction, so a transaction built against it stays valid indefinitely until used or until the
nonce is advanced out from under it.

```ts
import { NonceAccount, SystemProgram } from "@solana/web3.js";

// First instruction in the transaction MUST be advanceNonceAccount
const advanceIx = SystemProgram.nonceAdvance({
  noncePubkey: nonceAccountPubkey,
  authorizedPubkey: nonceAuthorityPubkey,
});

const message = new TransactionMessage({
  payerKey: feePayer,
  recentBlockhash: currentNonceValue, // from getNonce, NOT getLatestBlockhash
  instructions: [advanceIx, ...yourInstructions],
}).compileToV0Message();
```

Trade-off: every nonce-based transaction consumes the nonce (advancing it), so two transactions
built against the same nonce value can't both land - only build one at a time per nonce, or use
multiple nonce accounts for concurrent flows.

## Common mistakes
- Polling confirmation with a fixed timeout instead of `lastValidBlockHeight` - either gives up
  too early on a transaction that would have landed, or hangs well past the point where it's
  actually impossible for it to land.
- Treating "no error from `sendTransaction`" as confirmation - it only means an RPC node accepted
  it for forwarding, not that it landed or even reached a leader.
- Reusing a blockhash fetched at the start of a multi-step flow (e.g. after a user approval step
  that took 30+ seconds) - re-fetch right before signing/sending.
