# Durable Nonces: Signing Without a Blockhash Clock

A normal transaction dies when its blockhash expires (~60–90s). When you **can't sign and send within that window**, use a **durable nonce** instead of a recent blockhash, so the transaction stays valid indefinitely until it lands once.

## When you actually need this

- **Offline / cold signing** — a hardware wallet or air-gapped signer that takes minutes/hours.
- **Multisig collection** — gathering N signatures over time (e.g. Squads) before submission.
- **Scheduled / custodial** — a transaction built now, broadcast later.
- **High-value treasury ops** where signing ceremony latency exceeds blockhash life.

If you're sending within seconds (the normal case), **don't** use a durable nonce — the recent-blockhash + retry loop is simpler. ([sending-and-confirming.md](sending-and-confirming.md))

## How it works

A **nonce account** (owned by the System Program) stores a stored blockhash value. Instead of a recent blockhash, the transaction's lifetime is anchored to that nonce, and its **first instruction must be `nonceAdvance`** (advance nonce). The stored nonce only changes when a transaction using it lands, which is what prevents replay: each nonce value is good for exactly one transaction, then advances.

Lifecycle:

1. **Create** the nonce account (rent-exempt, System Program), with a nonce authority.
2. **Read** the current nonce value from the account.
3. **Build** the transaction using the nonce as its lifetime, with `nonceAdvance` as the first instruction (authorized by the nonce authority).
4. **Sign** whenever you like — no clock pressure.
5. **Submit**. On landing, the stored nonce advances; the transaction can't be replayed.

## Kit

```ts
import {
  setTransactionMessageLifetimeUsingDurableNonce,
  createTransactionMessage,
  pipe,
  setTransactionMessageFeePayerSigner,
} from "@solana/kit";
import { getAdvanceNonceAccountInstruction } from "@solana-program/system";

// Read the nonce account first to get { nonce, nonceAuthority }.
const message = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(feePayer, m),
  (m) =>
    setTransactionMessageLifetimeUsingDurableNonce(
      { nonce, nonceAccountAddress, nonceAuthorityAddress },
      m,
    ), // this also prepends the required nonceAdvance instruction
  (m) => appendTransactionMessageInstructions(yourInstructions, m),
);
// Sign now or later; submit when ready. No lastValidBlockHeight to race.
```

## Confirming

There's no blockhash-expiry path, so the outer rebuild loop from [sending-and-confirming.md](sending-and-confirming.md) collapses: you re-send the same signed transaction until it confirms. It cannot expire — it only stops being valid once it lands and the nonce advances (or if the nonce is advanced by another transaction first).

## Common Mistakes

- **Forgetting `nonceAdvance` as the first instruction** → the durable nonce isn't consumed correctly; Kit's `setTransactionMessageLifetimeUsingDurableNonce` adds it for you, so don't add a second one.
- **Reusing a nonce value after it advanced** → the transaction is invalid; always read the current nonce before building.
- **Using durable nonces for normal fast sends** → unnecessary complexity and an extra rent-exempt account.
- **Two transactions sharing one nonce in flight** → only one lands; the other becomes invalid once the nonce advances. Use separate nonce accounts for parallel flows.
