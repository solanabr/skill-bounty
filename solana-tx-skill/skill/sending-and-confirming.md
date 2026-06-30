# Sending & Confirming Reliably

This is where transactions are won or lost. The two failure modes: the transaction **expires** (its blockhash dies before it lands) or it **fails deterministically** (a program error you should stop on, not retry).

## The lifetime model (internalize this)

A signed transaction is valid only while its blockhash is recent — concretely, until the chain reaches the blockhash's **`lastValidBlockHeight`** (roughly 150 slots / ~60–90s after the blockhash was produced). Key consequences:

- **Retrying = re-sending the exact same signed bytes** within that window. RPC nodes drop transactions from their mempool, so re-broadcasting the *same* signature repeatedly is correct and safe (it's idempotent — only one can land).
- **You do not rebuild on a normal retry.** You only rebuild (new blockhash, re-sign) *after* the blockhash expires.
- A transaction that "disappeared" almost always expired; it wasn't rejected.

## Path 1 — `sendAndConfirmTransactionFactory` (Kit, default)

Handles confirmation polling and block-height tracking for you. Use it for most flows.

```ts
import {
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  getSignatureFromTransaction,
  sendAndConfirmTransactionFactory,
  signTransactionMessageWithSigners,
} from "@solana/kit";

const rpc = createSolanaRpc("https://your-rpc");
const rpcSubscriptions = createSolanaRpcSubscriptions("wss://your-rpc");

const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

const signedTx = await signTransactionMessageWithSigners(finalMessage);
const signature = getSignatureFromTransaction(signedTx);

try {
  await sendAndConfirm(signedTx, { commitment: "confirmed" });
  console.log("Landed:", signature);
} catch (e) {
  // Distinguish expiry vs program error (see "Error handling" below).
  throw e;
}
```

This requires a WebSocket subscription endpoint. If you only have HTTP, use Path 2.

## Path 2 — Manual re-send loop (max control, HTTP-only)

Re-broadcasts the same signed transaction on an interval until it confirms or its blockhash expires. This is the pattern trading infra uses.

```ts
import {
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
} from "@solana/kit";

async function sendUntilConfirmed(rpc, signedTx, lastValidBlockHeight: bigint) {
  const wire = getBase64EncodedWireTransaction(signedTx);
  const signature = getSignatureFromTransaction(signedTx);

  const send = () =>
    rpc
      .sendTransaction(wire, {
        encoding: "base64",
        skipPreflight: true,      // we already simulated; see note below
        maxRetries: 0n,           // we own the retry loop, not the RPC node
        preflightCommitment: "confirmed",
      })
      .send()
      .catch(() => {});           // swallow transient send errors; we retry

  await send();
  const interval = setInterval(send, 2000); // re-broadcast every ~2s

  try {
    while (true) {
      const status = await rpc
        .getSignatureStatuses([signature])
        .send()
        .then((r) => r.value[0]);

      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
        if (status.err) throw new Error(`Tx failed on-chain: ${JSON.stringify(status.err)}`);
        return signature; // landed
      }

      const currentHeight = await rpc.getBlockHeight({ commitment: "confirmed" }).send();
      if (currentHeight > lastValidBlockHeight) {
        throw new BlockhashExpiredError(signature); // rebuild + retry upstream
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  } finally {
    clearInterval(interval);
  }
}
```

### Knobs explained

| Knob | Recommendation | Why |
|------|----------------|-----|
| `skipPreflight` | `true` **only if you already simulated** | Preflight re-simulates on the RPC node, adding latency; skip it when you've validated. Keep `false` if you didn't simulate. |
| `maxRetries` | `0` when you run your own loop | Otherwise the RPC node *and* your loop both retry — duplicate work, no benefit. |
| `preflightCommitment` | `confirmed` | Match the commitment you confirm at. |
| Re-broadcast interval | ~2s | Frequent enough to survive mempool eviction, not so frequent you self-spam. |
| Confirm commitment | `confirmed` for UX, `finalized` for irreversible value | `finalized` is slower but cannot be rolled back. |

## Rebuild-on-expiry (the outer loop)

```
attempt = 0
while attempt < MAX_ATTEMPTS:
    blockhash = getLatestBlockhash()
    tx = build(instructions, blockhash, computeBudget, priorityFee × bump(attempt))
    signed = sign(tx)
    try:
        return sendUntilConfirmed(signed, blockhash.lastValidBlockHeight)
    except BlockhashExpiredError:
        attempt += 1          # rebuild fresh, optionally raise the fee
    except ProgramError as e:
        raise e               # deterministic — do NOT retry, surface it
```

The discipline that separates reliable infra from flaky scripts: **expiry → rebuild & retry; program error → stop.** Looping on a deterministic failure just burns fees.

## Error handling: expiry vs deterministic failure

```ts
import { isSolanaError, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE } from "@solana/kit";

if (isSolanaError(e, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE)) {
  // Preflight caught a program/account error → deterministic. Decode and stop.
  // Inspect e.context for logs. See simulation.md for decoding custom error codes.
}
```

- **Blockhash not found / expired** → transient, rebuild.
- **Preflight failure / `InstructionError` / custom program error** → deterministic, stop and report. → [simulation.md](simulation.md)
- **Insufficient funds for fee/rent** → stop; the fee payer needs SOL.

## Legacy (web3.js v1) interop

If you're stuck on v1, `connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight })` is the supported confirmation shape (the bare-signature overload is deprecated). For new code, prefer Kit. Boundary patterns: solana-dev → [kit-web3-interop.md](https://github.com/solana-foundation/solana-dev-skill/blob/main/skill/references/kit-web3-interop.md).

## Redundancy

For high-stakes sending, broadcast through more than one RPC provider (sequential failover or parallel race). Kit's customizable RPC transport lets you build a redundant client, or use a routing layer. Don't let a single RPC's mempool be your only path.

## Common Mistakes

- **Rebuilding (new blockhash) on every retry** → you keep resetting the clock and generating new signatures; the old ones may still land, risking a double-send. Re-send the *same* signed tx within the window; only rebuild after expiry.
- **Both RPC `maxRetries` and a manual loop** → redundant.
- **Skipping preflight without simulating first** → you broadcast guaranteed-to-fail transactions and pay nothing useful for it.
- **Confirming at `processed`** → not safe; can be dropped. Use `confirmed`/`finalized`.
