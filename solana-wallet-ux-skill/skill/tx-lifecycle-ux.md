# Transaction Lifecycle UX

Confirmation state management: processed → confirmed → finalized, WebSocket vs polling, timeout and dropped transaction detection, and UI states for each confirmation stage.

---

## Confirmation Levels

| Level | What it means | Latency | Fork risk | Use for |
|-------|--------------|---------|-----------|---------|
| `processed` | Highest slot the node has processed | ~400ms | ~5% chance of fork drop | Optimistic previews only |
| `confirmed` | 2/3 of active stake has voted to confirm | ~1-2s | Very low | **Default for most UI updates** |
| `finalized` | Maximum vote lockout, 2/3 stake | ~30s | Zero (immutable) | Critical state reads, settlement |

**Rule**: Use `confirmed` for almost all UI updates. Use `finalized` only when you need the strongest guarantee and can tolerate the delay (e.g., before allowing a withdrawal, before showing a "completed" state for irreversible actions).

---

## UI States Per Confirmation Stage

```
Signing → Submitted → Confirming → Confirmed → Finalized
   |          |           |             |            |
   |          |           |             |            └─ Final "success" state
   |          |           |             └─ Show success, enable next action
   |          |           └─ Show spinner + "Confirming on Solana..."
   |          └─ Show "Transaction sent" + explorer link
   └─ Wallet popup open, waiting for user approval

Error states:
  Rejected → User declined in wallet → Show retry option
  Failed   → Transaction landed but failed → Show error + retry
  Dropped  → Not included in block → Show "retry with higher fee" (see retry-dropped.md)
  Timeout  → No confirmation within expected window → Show "checking status..."
```

### State Machine

```typescript
type TxStatus =
  | { state: 'idle' }
  | { state: 'signing' }
  | { state: 'submitted'; signature: string }
  | { state: 'confirming'; signature: string }
  | { state: 'confirmed'; signature: string; slot: bigint }
  | { state: 'finalized'; signature: string; slot: bigint }
  | { state: 'rejected'; error: string }
  | { state: 'failed'; signature: string; error: string }
  | { state: 'dropped'; signature: string }
  | { state: 'timeout'; signature: string };

type TxAction =
  | { type: 'SIGN' }
  | { type: 'SUBMIT'; signature: string }
  | { type: 'CONFIRMING'; signature: string }
  | { type: 'CONFIRM'; signature: string; slot: bigint }
  | { type: 'FINALIZE'; signature: string; slot: bigint }
  | { type: 'REJECT'; error: string }
  | { type: 'FAIL'; signature: string; error: string }
  | { type: 'DROP'; signature: string }
  | { type: 'TIMEOUT'; signature: string };

function txReducer(state: TxStatus, action: TxAction): TxStatus {
  switch (action.type) {
    case 'SIGN':      return { state: 'signing' };
    case 'SUBMIT':    return { state: 'submitted', signature: action.signature };
    case 'CONFIRMING': return { state: 'confirming', signature: action.signature };
    case 'CONFIRM':   return { state: 'confirmed', signature: action.signature, slot: action.slot };
    case 'FINALIZE':  return { state: 'finalized', signature: action.signature, slot: action.slot };
    case 'REJECT':    return { state: 'rejected', error: action.error };
    case 'FAIL':      return { state: 'failed', signature: action.signature, error: action.error };
    case 'DROP':      return { state: 'dropped', signature: action.signature };
    case 'TIMEOUT':   return { state: 'timeout', signature: action.signature };
    default:          return state;
  }
}
```

---

## WebSocket Confirmation (Recommended)

WebSocket `signatureSubscribe` provides real-time confirmation without polling. This is the preferred method for 2026 dApps.

### Using @solana/kit

```typescript
import { createSolanaRpcSubscriptions, type Signature } from '@solana/kit';

const rpcSubscriptions = createSolanaRpcSubscriptions('wss://api.mainnet.solana.com');

async function waitForConfirmation(
  signature: string,
  commitment: 'confirmed' | 'finalized' = 'confirmed',
  timeoutMs = 60_000
): Promise<{ confirmed: boolean; error: string | null; slot: bigint }> {
  const subscription = await rpcSubscriptions
    .signatureNotifications(signature as Signature, {
      commitment,
      enableReceivedNotification: true, // Get early "received" feedback
    })
    .subscribe({ abortSignal: AbortSignal.timeout(timeoutMs) });

  try {
    for await (const notification of subscription) {
      if (notification.value === 'receivedSignature') {
        // Early notification: RPC received the tx but hasn't processed it yet
        // Update UI to show "Transaction received, waiting for confirmation..."
        continue;
      }

      // Terminal notification: tx reached the requested commitment
      return {
        confirmed: notification.value.err === null,
        error: notification.value.err ? JSON.stringify(notification.value.err) : null,
        slot: notification.context?.slot ?? 0n,
      };
    }
  } catch (err) {
    // AbortSignal.timeout throws an AbortError when the timeout fires
    if (err.name === 'AbortError') {
      return { confirmed: false, error: 'Timeout waiting for confirmation', slot: 0n };
    }
    throw err;
  }

  // Subscription ended without terminal notification = timeout
  return { confirmed: false, error: 'Timeout waiting for confirmation', slot: 0n };
}
```

### Using @solana/web3.js (legacy)

```typescript
connection.onSignature(
  signature,
  (signatureResult, context) => {
    if (signatureResult.err) {
      // Transaction failed
      dispatch({ type: 'FAIL', signature, error: JSON.stringify(signatureResult.err) });
    } else {
      // Transaction confirmed at requested commitment
      dispatch({ type: 'CONFIRM', signature, slot: BigInt(context.slot) });
    }
  },
  'confirmed'
);
```

---

## Polling Confirmation (Fallback)

If WebSocket connections are unreliable or unavailable, fall back to polling:

```typescript
async function pollForConfirmation(
  rpc: Rpc<SolanaRpcApi>,
  signature: string,
  commitment: 'confirmed' | 'finalized' = 'confirmed',
  options: { intervalMs?: number; timeoutMs?: number } = {}
): Promise<{ confirmed: boolean; error: string | null; slot: bigint }> {
  const { intervalMs = 2_000, timeoutMs = 60_000 } = options;
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const { value: statuses } = await rpc.getSignatureStatuses([signature]).send();
    const status = statuses[0];

    if (status) {
      if (status.err) {
        return { confirmed: false, error: JSON.stringify(status.err), slot: 0n };
      }
      if (status.confirmationStatus === commitment ||
          (commitment === 'confirmed' && status.confirmationStatus === 'finalized')) {
        return { confirmed: true, error: null, slot: BigInt(status.slot ?? 0) };
      }
    }

    await sleep(intervalMs);
  }

  return { confirmed: false, error: 'Timeout waiting for confirmation', slot: 0n };
}
```

---

## Full Send + Confirm Flow

### Using @solana/kit (composable confirmation)

```typescript
import {
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  sendAndConfirmTransactionFactory,
  getSignatureFromTransaction,
} from '@solana/kit';

const rpc = createSolanaRpc('https://api.mainnet.solana.com');
const rpcSubscriptions = createSolanaRpcSubscriptions('wss://api.mainnet.solana.com');

// Factory creates a composable send-and-confirm function
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

// The signature is deterministic — known BEFORE sending
const signature = getSignatureFromTransaction(signedTransaction);

// Send and confirm in one call
try {
  await sendAndConfirm(signedTransaction, { commitment: 'confirmed' });
  // Confirmed! Update UI to success state.
} catch (err) {
  if (isSolanaError(err, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE)) {
    // Simulation failed during preflight
    const cause = err.cause;
    // Parse the error (see error-recovery.md)
  }
}
```

### React Hook for Full Flow

```typescript
function useTransactionFlow() {
  const [status, dispatch] = useReducer(txReducer, { state: 'idle' });
  const provider = getPhantomProvider();
  const rpc = useRef(createSolanaRpc(RPC_URL)).current;
  const rpcSubs = useRef(createSolanaRpcSubscriptions(WS_URL)).current;

  const send = useCallback(async (transaction: Transaction) => {
    let signature = '';
    try {
      dispatch({ type: 'SIGN' });

      // 1. Sign and send via wallet
      ({ signature } = await provider.signAndSendTransaction(transaction));
      dispatch({ type: 'SUBMIT', signature });
      dispatch({ type: 'CONFIRMING', signature });

      // 2. Wait for confirmation via WebSocket
      const result = await waitForConfirmation(signature, 'confirmed', 60_000);

      if (result.confirmed) {
        dispatch({ type: 'CONFIRM', signature, slot: result.slot });
        // Optionally wait for finalized
        const finalResult = await waitForConfirmation(signature, 'finalized', 90_000);
        if (finalResult.confirmed) {
          dispatch({ type: 'FINALIZE', signature, slot: finalResult.slot });
        } else if (finalResult.error) {
          dispatch({ type: 'FAIL', signature, error: finalResult.error });
        }
      } else if (result.error) {
        dispatch({ type: 'FAIL', signature, error: result.error });
      }
    } catch (err: any) {
      if (err.code === 4001) {
        dispatch({ type: 'REJECT', error: 'User rejected the transaction' });
      } else {
        dispatch({ type: 'FAIL', signature, error: err.message });
      }
    }
  }, [provider, rpc, rpcSubs]);

  return { status, send };
}
```

---

## Timeout and Dropped Transaction Detection

### Blockhash Expiry Window

Transactions are valid for ~60-90 seconds (151 blockhashes at ~400ms per slot). If a transaction is not confirmed within this window, it will never land.

```typescript
async function detectTimeoutOrFailure(
  rpc: Rpc<SolanaRpcApi>,
  signature: string,
  blockhash: string,
  lastValidBlockHeight: bigint,
  timeoutMs = 90_000
): Promise<'confirmed' | 'failed' | 'dropped' | 'timeout'> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const { value: status } = await rpc.getSignatureStatuses([signature]).send();
    const txStatus = status[0];

    if (txStatus?.confirmationStatus === 'confirmed' ||
        txStatus?.confirmationStatus === 'finalized') {
      return 'confirmed';
    }

    if (txStatus?.err) {
      return 'failed'; // Transaction landed but instruction failed
    }

    // Check if blockhash has expired
    const { value: currentBlockHeight } = await rpc.getBlockHeight().send();
    if (currentBlockHeight > lastValidBlockHeight) {
      return 'dropped'; // Blockhash expired — tx will never land
    }

    await sleep(2_000);
  }

  return 'timeout';
}
```

### UI for Dropped/Timeout

```tsx
function TransactionStatus({ status }: { status: TxStatus }) {
  switch (status.state) {
    case 'confirming':
      return <Spinner label="Confirming on Solana..." />;
    case 'confirmed':
      return (
        <SuccessAlert>
          Transaction confirmed
          <a href={`https://solscan.io/tx/${status.signature}`} target="_blank">
            View on Solscan
          </a>
        </SuccessAlert>
      );
    case 'failed':
      return (
        <ErrorAlert>
          <p>Transaction landed but failed.</p>
          <p>{status.error}</p>
          <RetryButton
            label="Retry after fixing the error"
            onClick={() => retryAfterFixing(status.signature)}
          />
        </ErrorAlert>
      );
    case 'dropped':
      return (
        <ErrorAlert>
          <p>Transaction was not included in a block.</p>
          <p>This usually happens during network congestion.</p>
          <RetryButton
            label="Retry with higher priority fee"
            onClick={() => resubmitWithHigherFee(status.signature)}
          />
        </ErrorAlert>
      );
    case 'timeout':
      return (
        <WarningAlert>
          <p>Transaction is taking longer than expected.</p>
          <p>It may still be processing. Check status in a block explorer.</p>
          <a href={`https://solscan.io/tx/${status.signature}`} target="_blank">
            Check on Solscan
          </a>
        </WarningAlert>
      );
    default:
      return null;
  }
}
```

---

## Explorer Link Pattern

Show the transaction signature as a link to a block explorer immediately after submission — before confirmation. The signature is deterministic and known as soon as the fee payer signs.

```typescript
const EXPLORERS = {
  solscan: (sig: string) => `https://solscan.io/tx/${sig}`,
  solanaFm: (sig: string) => `https://solana.fm/tx/${sig}`,
  explorer: (sig: string) => `https://explorer.solana.com/tx/${sig}`,
};

function ExplorerLink({ signature, label = 'View transaction' }: {
  signature: string;
  label?: string;
}) {
  return (
    <a
      href={EXPLORERS.solscan(signature)}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </a>
  );
}
```

> **Note**: For versioned transactions, always pass `maxSupportedTransactionVersion: 0` when fetching transaction details via RPC. Without this, the RPC will error on blocks containing v0 transactions.

---

## `enableReceivedNotification` for Early Feedback

The `enableReceivedNotification: true` option on `signatureSubscribe` sends an early notification when the RPC node first receives the transaction — before it's processed. This lets you show "Transaction received" feedback faster.

```typescript
const subscription = await rpcSubscriptions
  .signatureNotifications(sig, {
    commitment: 'confirmed',
    enableReceivedNotification: true,
  })
  .subscribe({ abortSignal });

for await (const notification of subscription) {
  if (notification.value === 'receivedSignature') {
    // Update UI: "Transaction received by network..."
    // Don't change the main status — still waiting for confirmation
    updateProgressStep('received');
    continue;
  }
  // Terminal notification — confirmed or failed
  break;
}
```

---

## Accessibility for Transaction Status

```tsx
// Live region for screen reader announcements
<div aria-live="polite" aria-atomic="true" className="sr-only">
  {status.state === 'signing' && 'Waiting for wallet approval...'}
  {status.state === 'submitted' && 'Transaction submitted to Solana network.'}
  {status.state === 'confirming' && 'Transaction confirming...'}
  {status.state === 'confirmed' && 'Transaction confirmed.'}
  {status.state === 'finalized' && 'Transaction finalized.'}
  {status.state === 'rejected' && 'Transaction rejected by user.'}
  {status.state === 'failed' && `Transaction failed: ${status.error}`}
  {status.state === 'dropped' && 'Transaction was not included in a block.'}
</div>
```

---

## Best Practices

- [ ] Use `confirmed` as the default commitment for UI updates — `finalized` only for critical operations
- [ ] Prefer WebSocket `signatureNotifications` over polling — lower latency, less RPC usage
- [ ] Use `enableReceivedNotification: true` for early "received" feedback
- [ ] Show explorer link immediately after submission (signature is deterministic)
- [ ] Implement timeout detection (~90s for blockhash expiry) and show retry option
- [ ] Detect blockhash expiry by comparing `blockHeight` to `lastValidBlockHeight`
- [ ] Use `aria-live="polite"` for status announcements to screen readers
- [ ] Pass `maxSupportedTransactionVersion: 0` when fetching v0 transactions
- [ ] Never block the UI during confirmation — allow navigation, show status in a toast/sidebar
- [ ] Test with devnet (slower confirmation) to verify timeout handling
