# Multi-Transaction Flows

Address Lookup Tables, versioned transactions, batch signing, and partial failure UX. Covers the 1232-byte limit, account compression via ALTs, sequential vs atomic batch execution, and handling partial failures.

---

## Address Lookup Tables (ALTs)

ALTs compress transaction size by replacing 32-byte account addresses with a 32-byte ALT address + 1-byte index. This allows up to 256 accounts per transaction (vs 35 for legacy).

| | Legacy | v0 with ALTs |
|---|---|---|
| Max accounts | 35 | 256 |
| Address size | 32 bytes each | 1 byte index |
| Transaction size limit | 1232 bytes | 1232 bytes (same) |
| Signers in ALT | Not allowed | Signers must be encoded directly |

### Creating an ALT

```typescript
import {
  getCreateLookupTableInstruction,
  findAddressLookupTablePda,
} from '@solana/kit';

// Derive the ALT address
const [altAddress, bump] = findAddressLookupTablePda({
  authority: payerAddress,
  recentSlot: BigInt(recentSlot),
});

// Create the lookup table on-chain
const createAltIx = getCreateLookupTableInstruction({
  authority: payerAddress,
  recentSlot: BigInt(recentSlot),
  payer: payerAddress,
  lookupTableAddress: altAddress,
});
```

### Extending an ALT

```typescript
import { getExtendLookupTableInstruction } from '@solana/kit';

const extendIx = getExtendLookupTableInstruction({
  lookupTableAddress: altAddress,
  authority: payerAddress,
  payer: payerAddress,
  newAddresses: [address1, address2, address3, /* ... up to 256 */],
});
```

### Fetching and Using an ALT

```typescript
import { fetchAddressLookupTable, compressTransactionMessageUsingAddressLookupTables } from '@solana/kit';

// Fetch the ALT from chain
const { data: alt } = await fetchAddressLookupTable(rpc, altAddress);

// Compress a transaction message using the ALT
const compressedMessage = compressTransactionMessageUsingAddressLookupTables(
  transactionMessage,
  { [altAddress]: alt.addresses },
);
```

### When to Use ALTs

| Scenario | Use ALTs? | Why |
|----------|-----------|-----|
| Simple transfer (2-3 accounts) | No | Overhead not worth it |
| Token swap (5-10 accounts) | No | Fits in legacy format |
| Multi-protocol DeFi tx (20+ accounts) | Yes | Won't fit without ALTs |
| Squads multisig (many signers) | No | Signers can't be in ALTs |
| Batch of related instructions (15+ accounts) | Yes | Saves significant space |

> **Signers cannot be in ALTs** — signer addresses must always be encoded directly in the transaction. Only non-signer accounts can be looked up.

---

## Versioned Transactions

| Version | Description | When to use |
|---------|-------------|-------------|
| `'legacy'` | Original Solana transaction format | Simple transactions without ALTs |
| `0` | Versioned transaction with ALT support | When you need >35 accounts or ALT compression |
| `1` | Versioned transaction with loaded addresses | When you need loaded-accounts-data-size reporting |

### Creating a v0 Transaction with @solana/kit

```typescript
import {
  createTransactionMessage,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstructions,
  compileTransaction,
} from '@solana/kit';

// Create a v0 transaction message
let message = createTransactionMessage({ version: 0 });

// Set fee payer
message = setTransactionMessageFeePayerSigner(payerSigner, message);

// Set blockhash lifetime
const { value: blockhash } = await rpc.getLatestBlockhash().send();
message = setTransactionMessageLifetimeUsingBlockhash(blockhash, message);

// Add instructions
message = appendTransactionMessageInstructions([ix1, ix2, ix3], message);

// (Optional) Compress with ALTs
message = compressTransactionMessageUsingAddressLookupTables(message, {
  [altAddress]: alt.addresses,
});

// Compile to a transaction
const compiledTx = compileTransaction(message);
```

### Fetching v0 Transactions

When fetching transactions that may be v0, always pass `maxSupportedTransactionVersion`:

```typescript
// BAD: Will error on blocks containing v0 transactions
const tx = await rpc.getTransaction(signature).send();

// GOOD: Specify max version
const tx = await rpc.getTransaction(signature, {
  maxSupportedTransactionVersion: 0,
}).send();
```

> **Critical**: If you don't pass `maxSupportedTransactionVersion`, the RPC will error on ANY block containing a v0 transaction. This affects `getTransaction`, `getBlock`, and `getSignaturesForAddress` calls.

---

## Batch Signing

### signAndSendAllTransactions (Phantom Extension)

```typescript
// Sign and send multiple transactions in one wallet interaction
const { signatures, publicKey } = await provider.signAndSendAllTransactions(
  [tx1, tx2, tx3],
  { skipPreflight: false, maxRetries: 3 }
);
// Returns one signature per transaction
```

> **Warning**: Only one Phantom approval window can be open at a time. If you fire multiple `signAndSendTransaction` calls simultaneously, you'll get error `-32002` ("Requested resource not available"). Use `signAndSendAllTransactions` for batch operations instead.

### Sequential vs Atomic Execution

| Strategy | Method | Atomicity | Use case |
|----------|--------|-----------|----------|
| **Sequential** | Send one at a time, wait for each to confirm | Each tx is independent | Independent operations |
| **Ordered batch** | `wait_for_commitment_to_send_next_transaction: true` | Ordered but not atomic | Multi-step operations where order matters |
| **Atomic (single tx)** | Combine all instructions in one transaction | All-or-nothing | Must succeed or fail together |
| **Jito bundle** | Submit as a bundle to Jito | Atomic at bundle level | MEV-sensitive sequences |

### Atomic: Combine Instructions in One Transaction (Recommended)

```typescript
// All instructions in one transaction = atomic (all succeed or all fail)
const message = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(payerSigner, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
  (m) => appendTransactionMessageInstructions([
    swapInstruction,
    depositInstruction,
    stakeInstruction,
  ], m),
);

// One signature, one confirmation, atomic execution
const signed = await signTransactionMessageWithSigners(message);
```

### Ordered Batch: Batch Send with Sequential Confirmation

```typescript
async function sendSequentialBatch(
  transactions: Transaction[],
  provider: PhantomProvider,
  rpcSubscriptions: RpcSubscriptions<SolanaRpcSubscriptionsApi>
): Promise<{ successes: string[]; failures: { index: number; error: string }[] }> {
  const successes: string[] = [];
  const failures: { index: number; error: string }[] = [];

  // Use signAndSendAllTransactions for the wallet interaction
  const { signatures } = await provider.signAndSendAllTransactions(transactions);

  // Wait for each to confirm sequentially
  for (let i = 0; i < signatures.length; i++) {
    const result = await waitForConfirmation(signatures[i], 'confirmed', 60_000);
    if (result.confirmed) {
      successes.push(signatures[i]);
    } else {
      failures.push({ index: i, error: result.error ?? 'Unknown error' });
    }
  }

  return { successes, failures };
}
```

---

## Partial Failure UX

When some transactions in a batch succeed and others fail:

```tsx
function BatchResult({ results }: {
  results: { successes: string[]; failures: { index: number; error: string }[] };
}) {
  const total = results.successes.length + results.failures.length;
  const allSucceeded = results.failures.length === 0;
  const allFailed = results.successes.length === 0;

  if (allSucceeded) {
    return <SuccessAlert>All {total} transactions confirmed.</SuccessAlert>;
  }

  if (allFailed) {
    return (
      <ErrorAlert>
        All {total} transactions failed.
        {results.failures.map(f => (
          <div key={f.index}>Transaction {f.index + 1}: {f.error}</div>
        ))}
      </ErrorAlert>
    );
  }

  // Partial failure — the most complex UX case
  return (
    <div className="partial-failure">
      <div className="summary">
        {results.successes.length} succeeded, {results.failures.length} failed
      </div>

      <div className="successes">
        <h4>Confirmed</h4>
        {results.successes.map((sig, i) => (
          <div key={sig}>
            <span>Transaction {i + 1}</span>
            <a href={`https://solscan.io/tx/${sig}`} target="_blank">
              View
            </a>
          </div>
        ))}
      </div>

      <div className="failures">
        <h4>Failed</h4>
        {results.failures.map(f => (
          <div key={f.index}>
            <span>Transaction {f.index + 1}: {f.error}</span>
            <button onClick={() => retryTransaction(f.index)}>
              Retry
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Partial Failure Decision Framework

| Scenario | What happened | User action |
|----------|--------------|-------------|
| Tx 1 succeeds, Tx 2 fails | Tx 1 is on-chain, Tx 2 is not | Show "1 of 2 completed" + retry button for Tx 2 |
| Tx 1 fails, Tx 2 succeeds | Tx 2 executed without Tx 1 | May indicate unwanted state — show warning |
| All succeed | All confirmed | Show success |
| All fail | None confirmed | Show error + retry all |

> **Warning**: In a sequential batch, if Tx 1 fails and Tx 2 succeeds, Tx 2 may have executed in an unexpected state (it expected Tx 1 to have completed first). Always warn users about partial failures and provide context about what each transaction was supposed to do.

---

## Transaction Size Management

The 1232-byte limit is hard. If your transaction exceeds it:

```
+---------------------------------------------------+
|           Transaction Size Budget                 |
|---------------------------------------------------|
| Signatures: 64 bytes each                         |
| Message header: 3 bytes                           |
| Account addresses: 32 bytes each                  |
| (or 1 byte each via ALT index)                    |
| Instruction data: variable                        |
|---------------------------------------------------|
| Total must be <= 1232 bytes                       |
+---------------------------------------------------+
```

### Detecting Size Exceeded

```typescript
import { isSolanaError, SOLANA_ERROR__TRANSACTION__EXCEEDS_SIZE_LIMIT } from '@solana/kit';

try {
  const compiled = compileTransaction(message);
} catch (e) {
  if (isSolanaError(e, SOLANA_ERROR__TRANSACTION__EXCEEDS_SIZE_LIMIT)) {
    console.error(`Size ${e.context.transactionSize} > limit ${e.context.transactionSizeLimit}`);
    // Suggest: use ALTs, split into multiple transactions, or reduce instructions
  }
}
```

### Strategies for Fitting Under the Limit

1. **Use ALTs** — compress non-signer account addresses from 32 bytes to 1 byte
2. **Split into multiple transactions** — break multi-instruction flows into sequential txs
3. **Reduce instruction count** — combine related operations in a single program call
4. **Use shorter instruction data** — minimize serialized arguments

---

## Phantom's `signAndSendAllTransactions` vs Sequential `signAndSendTransaction`

| Approach | Wallet interactions | Serial approval | Atomicity |
|----------|--------------------|-----------------|-----------|
| `signAndSendAllTransactions` | 1 (batch) | User approves all at once | None — each tx lands independently |
| Sequential `signAndSendTransaction` | N (one per tx) | User approves each separately | None — but user can abort mid-sequence |
| Single tx with all instructions | 1 | Single approval | Atomic — all or nothing |

> **Recommendation**: If the operations MUST all succeed or fail together, combine them into a single transaction. If they're independent, use `signAndSendAllTransactions`. If the user should be able to abort after seeing the first result, use sequential `signAndSendTransaction`.

---

## Best Practices

- [ ] Use v0 transactions when you need >35 accounts — legacy transactions can't fit
- [ ] Always pass `maxSupportedTransactionVersion: 0` when fetching transactions from RPC
- [ ] Create and extend ALTs before the user-facing transaction — ALTs are separate on-chain accounts
- [ ] Use ALTs for non-signer accounts only — signer addresses can't be compressed
- [ ] Combine related instructions into one transaction for atomic execution (all-or-nothing)
- [ ] Use `signAndSendAllTransactions` for batch signing — avoids `-32002` "resource busy" error
- [ ] Never fire multiple `signAndSendTransaction` calls simultaneously — one Phantom window at a time
- [ ] For partial failures, show which transactions succeeded and which failed, with retry for failed ones
- [ ] Warn users when a partial failure could leave the system in an unexpected state
- [ ] Detect `SOLANA_ERROR__TRANSACTION__EXCEEDS_SIZE_LIMIT` and suggest ALTs or splitting
- [ ] Test batch transactions on devnet first — partial failures are hard to reproduce
