# Retry & Dropped Transaction Handling

Patterns for handling blockhash expiry, resubmission, priority fee escalation, idempotency, and dropped transaction recovery.

---

## Blockhash Expiry

Transactions expire when their blockhash is no longer "recent enough."

| Parameter | Value |
|-----------|-------|
| Blockhash queue depth | 300 most recent blockhashes |
| Valid blockhashes for processing | 151 (max processing age of 150) |
| Slot duration | ~400ms (can fluctuate 400-600ms) |
| **Effective validity window** | **~60-90 seconds** |
| `getLatestBlockhash` returns | `{ blockhash, lastValidBlockHeight }` |

### Detecting Expiry

```typescript
async function isBlockhashExpired(
  rpc: Rpc<SolanaRpcApi>,
  lastValidBlockHeight: bigint
): Promise<boolean> {
  const { value: currentHeight } = await rpc.getBlockHeight().send();
  return currentHeight > lastValidBlockHeight;
}
```

---

## Resubmission with Fresh Blockhash

When a transaction's blockhash expires before it's confirmed, you must rebuild and re-sign with a new blockhash:

### Using @solana/kit

```typescript
import {
  createSolanaRpc,
  getLatestBlockhash,
  setTransactionMessageLifetimeUsingBlockhash,
  setTransactionMessageComputeUnitPrice,
  signTransactionMessageWithSigners,
  getSignatureFromTransaction,
  getBase64EncodedWireTransaction,
} from '@solana/kit';

async function resubmitWithFreshBlockhash(
  transactionMessage: TransactionMessage,
  rpc: Rpc<SolanaRpcApi>
): Promise<{ signature: string; signedTransaction: Transaction }> {
  // 1. Fetch a fresh blockhash
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

  // 2. Update the transaction message with the new blockhash
  const refreshedMessage = setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    transactionMessage
  );

  // 3. Re-sign (signatures are tied to the blockhash)
  const signedTransaction = await signTransactionMessageWithSigners(refreshedMessage);

  // 4. Get the new signature (it changes because the blockhash changed)
  const signature = getSignatureFromTransaction(signedTransaction);

  // 5. Resubmit
  const wireTx = getBase64EncodedWireTransaction(signedTransaction);
  await rpc.sendTransaction(wireTx, { encoding: 'base64' }).send();

  return { signature, signedTransaction };
}
```

### Using @solana/web3.js (legacy)

```typescript
async function resubmitWithFreshBlockhash(
  transaction: Transaction,
  provider: PhantomProvider,
  connection: Connection
): Promise<string> {
  // 1. Fetch fresh blockhash
  const { blockhash } = await connection.getLatestBlockhash('confirmed');

  // 2. Replace blockhash in the transaction
  transaction.recentBlockhash = blockhash;

  // 3. Clear existing signatures (they're invalid with new blockhash)
  transaction.signatures = [];

  // 4. Re-sign via wallet
  const { signature } = await provider.signAndSendTransaction(transaction);
  return signature;
}
```

---

## Full Retry Flow

```typescript
type RetryConfig = {
  maxRetries: number;
  initialFeeMicroLamports: number;
  feeEscalationFactor: number; // multiply fee by this on each retry
  blockhashRefreshThresholdMs: number; // refresh blockhash if older than this
};

const DEFAULT_RETRY: RetryConfig = {
  maxRetries: 3,
  initialFeeMicroLamports: 10_000,
  feeEscalationFactor: 2,
  blockhashRefreshThresholdMs: 20_000,
};

async function sendWithRetry(
  transactionMessage: TransactionMessage,
  rpc: Rpc<SolanaRpcApi>,
  rpcSubscriptions: Rpc<SolanaRpcSubscriptionsApi>,
  config: Partial<RetryConfig> = {}
): Promise<string> {
  const cfg = { ...DEFAULT_RETRY, ...config };
  let attempt = 0;
  let currentFee = cfg.initialFeeMicroLamports;

  while (attempt < cfg.maxRetries) {
    attempt++;

    // 1. Get fresh blockhash
    const { value: blockhash } = await rpc.getLatestBlockhash().send();

    // 2. Set blockhash + priority fee (escalated on retry)
    let message = setTransactionMessageLifetimeUsingBlockhash(blockhash, transactionMessage);
    message = setTransactionMessageComputeUnitPrice(BigInt(currentFee), message);

    // 3. Sign and send
    const signed = await signTransactionMessageWithSigners(message);
    const signature = getSignatureFromTransaction(signed);
    const wireTx = getBase64EncodedWireTransaction(signed);

    try {
      await rpc.sendTransaction(wireTx, { encoding: 'base64', skipPreflight: false }).send();
    } catch (err) {
      if (isBlockhashExpiredError(err) && attempt < cfg.maxRetries) {
        // Blockhash expired — retry with fresh one
        continue;
      }
      throw err;
    }

    // 4. Wait for confirmation with timeout
    const result = await waitForConfirmation(signature, 'confirmed', 60_000);

    if (result.confirmed) {
      return signature;
    }

    // 5. Not confirmed — check if dropped
    const { value: blockHeight } = await rpc.getBlockHeight().send();
    if (blockHeight > blockhash.lastValidBlockHeight) {
      // Blockhash expired — escalate fee and retry
      currentFee = Math.ceil(currentFee * cfg.feeEscalationFactor);
      if (attempt < cfg.maxRetries) {
        continue;
      }
    }

    // Timeout — retry
    currentFee = Math.ceil(currentFee * cfg.feeEscalationFactor);
  }

  throw new Error(`Transaction failed after ${cfg.maxRetries} attempts`);
}
```

> **Wallet signing vs local signing**: `sendWithRetry` above uses `signTransactionMessageWithSigners` — a **local-signer** API from `@solana/kit`. The signer is embedded in the `transactionMessage` and no wallet popup is needed per retry. For **wallet-based signing** (Phantom, Solflare), each retry requires the user to re-approve in a wallet popup — you cannot silently re-sign. In that case, only the blockhash refresh and fee escalation logic applies; the actual re-sign must happen via `provider.signTransaction` or `provider.signAndSendTransaction` with user interaction each time.

---

## Priority Fee Escalation

When a transaction is dropped due to congestion, escalate the priority fee on each retry:

```
Attempt 1: 10,000 micro-lamports  →  dropped
Attempt 2: 20,000 micro-lamports  →  dropped
Attempt 3: 40,000 micro-lamports  →  confirmed
```

```typescript
function escalateFee(
  currentFee: number,
  factor: number = 2,
  maxFee: number = 5_000_000 // Cap at 5M micro-lamports (5 SOL per 1M CU)
): number {
  return Math.min(currentFee * factor, maxFee);
}
```

### UI for Retry with Escalation

```tsx
function RetryWithHigherFee({
  onRetry,
  currentFee,
  suggestedFee,
}: {
  onRetry: () => void;
  currentFee: number;
  suggestedFee: number;
}) {
  return (
    <div className="retry-prompt">
      <p>Your transaction was not included in a block.</p>
      <p>This usually happens during network congestion.</p>
      <div className="fee-comparison">
        <span>Previous fee: ~{formatMicroLamports(currentFee)} SOL</span>
        <span>Suggested fee: ~{formatMicroLamports(suggestedFee)} SOL</span>
      </div>
      <button onClick={onRetry} className="primary">
        Retry with higher fee
      </button>
    </div>
  );
}
```

---

## Idempotency: Preventing Duplicate Submits

### Disable Button During Pending State

```tsx
function SendButton({ onSend, txStatus }: {
  onSend: () => void;
  txStatus: TxStatus;
}) {
  const isPending = ['signing', 'submitted', 'confirming'].includes(txStatus.state);

  return (
    <button
      onClick={onSend}
      disabled={isPending}
      aria-busy={isPending}
    >
      {isPending ? 'Processing...' : 'Send Transaction'}
    </button>
  );
}
```

### Prevent Double-Submit at the Logic Level

```typescript
const pendingTransactions = new Set<string>(); // Track pending tx fingerprints

function getTransactionFingerprint(message: TransactionMessage): string {
  // Hash the instructions + accounts (excluding blockhash/signature)
  const serialized = serializeTransactionMessageForFingerprint(message);
  return hashString(serialized);
}

async function safeSend(
  message: TransactionMessage,
  provider: PhantomProvider
): Promise<string> {
  const fingerprint = getTransactionFingerprint(message);

  if (pendingTransactions.has(fingerprint)) {
    throw new Error('This transaction is already being processed');
  }

  pendingTransactions.add(fingerprint);
  try {
    const { signature } = await provider.signAndSendTransaction(/* ... */);
    return signature;
  } finally {
    // Remove after confirmation or failure
    pendingTransactions.delete(fingerprint);
  }
}
```

---

## `maxRetries` Configuration

The `sendTransaction` RPC method accepts a `maxRetries` parameter:

| Value | Behavior |
|-------|----------|
| Not set (default) | RPC retries until finalized or blockhash expires |
| `0` | No retries by RPC — you handle retry logic yourself |
| `N` | RPC retries up to N times |

```typescript
// For manual retry control (recommended with Jito):
await rpc.sendTransaction(wireTx, {
  encoding: 'base64',
  maxRetries: 0,       // We handle retries ourselves
  skipPreflight: false, // Still simulate before sending
}).send();

// For standard transactions:
await rpc.sendTransaction(wireTx, {
  encoding: 'base64',
  maxRetries: 3,       // Let RPC retry up to 3 times
}).send();
```

> **When using Jito bundles**: Always set `maxRetries: 0` and `skipPreflight: true`. Jito handles the submission. Your code should not retry through the standard RPC path simultaneously.

---

## Durable Nonce for Offline Signing

If a transaction may take longer than 90 seconds to collect all signatures (e.g., multi-party signing), use a durable nonce instead of a blockhash:

```typescript
import { setTransactionMessageLifetimeUsingDurableNonce } from '@solana/kit';

// Fetch the nonce account
const nonceAccount = await fetchNonceAccount(rpc, nonceAccountAddress);

const message = setTransactionMessageLifetimeUsingDurableNonce(
  {
    nonce: nonceAccount.data.nonce,
    nonceAccountAddress,
    nonceAuthorityAddress: nonceAccount.data.authority,
  },
  transactionMessage
);
// An AdvanceNonce instruction is automatically prepended (must be first instruction)
// The transaction does NOT expire with blockhash — valid until nonce is advanced
```

---

## Error Detection for Retry Decisions

```typescript
function shouldRetry(error: any): { retry: boolean; reason: string } {
  // Blockhash expired — always retry with fresh blockhash
  if (isBlockhashNotFoundError(error)) {
    return { retry: true, reason: 'blockhash_expired' };
  }

  // Account in use — wait and retry
  if (isAccountInUseError(error)) {
    return { retry: true, reason: 'account_in_use' };
  }

  // User rejected — never retry
  if (error.code === 4001) {
    return { retry: false, reason: 'user_rejected' };
  }

  // Insufficient funds — never retry (balance won't change)
  if (isInsufficientFundsError(error)) {
    return { retry: false, reason: 'insufficient_funds' };
  }

  // Simulation failure (program error) — don't retry, the tx is wrong
  if (isSimulationFailure(error)) {
    return { retry: false, reason: 'simulation_failed' };
  }

  // Network error — retry after delay
  if (error.code === 4900 || isNetworkError(error)) {
    return { retry: true, reason: 'network_error' };
  }

  return { retry: false, reason: 'unknown' };
}
```

---

## Anti-Patterns

```typescript
// BAD: Retrying a user-rejected transaction
catch (err) {
  if (err.code === 4001) {
    await retrySend(); // User said NO. Don't retry.
  }
}

// BAD: Retrying a simulation failure without changing anything
catch (err) {
  if (isSimulationFailure(err)) {
    await retrySend(tx); // Same tx will fail again!
  }
}

// BAD: Not clearing signatures when resubmitting with new blockhash
transaction.recentBlockhash = newBlockhash;
await provider.signAndSendTransaction(transaction);
// Old signatures are invalid — must clear and re-sign

// GOOD: Clear signatures, re-sign with new blockhash
transaction.recentBlockhash = newBlockhash;
transaction.signatures = [];
const { signature } = await provider.signAndSendTransaction(transaction);
```

---

## Best Practices

- [ ] Detect blockhash expiry by comparing `blockHeight` to `lastValidBlockHeight`
- [ ] Always fetch a fresh blockhash before resubmission
- [ ] Clear old signatures when replacing the blockhash — they're invalid
- [ ] Escalate priority fee on each retry (2x is a reasonable factor)
- [ ] Cap maximum retries at 3-5 to avoid infinite loops
- [ ] Cap maximum fee to prevent overpaying (e.g., 5M micro-lamports)
- [ ] Never retry user-rejected transactions (code 4001)
- [ ] Never retry simulation failures without changing the transaction
- [ ] Disable the submit button during pending state to prevent double-submits
- [ ] Use durable nonce for multi-party signing that may exceed 90 seconds
- [ ] Set `maxRetries: 0` when using Jito bundles — handle retries yourself
