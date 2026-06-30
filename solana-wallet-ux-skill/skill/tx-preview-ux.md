# Transaction Preview UX

Pre-sign transaction simulation and preview patterns: showing users what will happen BEFORE they sign, using `simulateTransaction` to compute balance changes, fees, and human-readable instruction decoding.

---

## Two Layers of Simulation

| Layer | Who controls it | What it shows | Customizable? |
|-------|----------------|---------------|---------------|
| **Wallet-side** (Phantom) | Phantom | Auto-simulates every tx before showing approval dialog. Shows simulation warning if it can't accurately simulate. | No — developer cannot customize |
| **dApp-side** (your code) | You | Pre-sign preview: balance changes, token movements, fee breakdown, instruction decode | Yes — full control over UI |

**Key insight**: Phantom automatically simulates and shows a preview in its approval dialog. Your dApp should ALSO simulate and show a preview BEFORE requesting the signature. This gives users two layers of transparency and reduces rejected transactions.

---

## dApp-Side Simulation Pattern

### Using @solana/kit

```typescript
import {
  createSolanaRpc,
  compileTransaction,
  getBase64EncodedWireTransaction,
  setTransactionMessageLifetimeUsingBlockhash,
  type TransactionMessage,
} from '@solana/kit';

const rpc = createSolanaRpc('https://api.mainnet.solana.com');

async function simulateForPreview(
  transactionMessage: TransactionMessage,
  payerAddress: string
): Promise<TransactionPreview> {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

  // Set lifetime constraint using the full blockhash object (includes lastValidBlockHeight)
  const messageWithLifetime = setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    transactionMessage
  );
  const compiledTx = compileTransaction(messageWithLifetime);

  const base64Tx = getBase64EncodedWireTransaction(compiledTx);

  const { value: simulation } = await rpc.simulateTransaction(base64Tx, {
    encoding: 'base64',
    replaceRecentBlockhash: true,
    sigVerify: false,               // Don't require signatures for preview
    innerInstructions: true,         // Show CPI calls
    commitment: 'confirmed',
  }).send();

  // Extract account keys from the transaction message — these index into
  // preBalances/postBalances and preTokenBalances/postTokenBalances arrays.
  // Note: for ALT-loaded addresses not in staticAccountKeys, fetch them
  // separately via `addressLookupTableAccounts` before simulation.
  const accountKeys = transactionMessage.header.staticAccountKeys.map(a => a.toString());

  return parseSimulationResult(simulation, payerAddress, accountKeys);
}
```

### Using @solana/web3.js (legacy)

```typescript
const simulation = await connection.simulateTransaction(transaction, {
  replaceRecentBlockhash: true,
  sigVerify: false,
  innerInstructions: true,
  commitment: 'confirmed',
});

// simulation.value.err — null if success, error object if failure
// simulation.value.fee — lamports
// simulation.value.unitsConsumed — compute units
// simulation.value.preBalances / postBalances — lamport balances per account
// simulation.value.preTokenBalances / postTokenBalances — token balances per account
// simulation.value.logs — program log messages
//
// NOTE: Account addresses come from the transaction message
// (transaction.message.accountKeys / message.staticAccountKeys), NOT from
// simulation.value.accounts (which is account *data* snapshots, only populated
// when config.addresses is passed). TokenBalance.accountIndex indexes into
// the account keys array.
```

---

## Parsing Simulation Results

### Balance Change Calculation

```typescript
type TokenBalanceChange = {
  address: string;
  mint: string;
  symbol: string;       // Not available from simulation — look up from token metadata
  change: number;       // UI units (positive = incoming, negative = outgoing)
  decimals: number;
};

type BalanceChange = {
  address: string;
  solChange: bigint;     // lamports (positive = incoming, negative = outgoing)
  tokenChanges: TokenBalanceChange[];
};

type TransactionPreview = {
  success: boolean;
  error: string | null;
  fee: bigint;           // lamports
  computeUnits: number;
  balanceChanges: BalanceChange[];
  logs: string[];
  innerInstructions: InnerInstruction[];
};

function parseSimulationResult(
  sim: SimulationResult,
  payerAddress: string,
  accountKeys: string[]
): TransactionPreview {
  const balanceChanges: BalanceChange[] = [];

  // SOL balance changes
  for (let i = 0; i < sim.preBalances.length; i++) {
    const pre = BigInt(sim.preBalances[i]);
    const post = BigInt(sim.postBalances[i]);
    const diff = post - pre;
    if (diff !== 0n) {
      balanceChanges.push({
        address: accountKeys[i] ?? `Account ${i}`,
        solChange: diff,
        tokenChanges: [],
      });
    }
  }

  // Token balance changes
  const tokenChanges = parseTokenBalanceChanges(
    sim.preTokenBalances,
    sim.postTokenBalances,
    accountKeys
  );

  // Merge token changes into balance changes
  for (const tc of tokenChanges) {
    const existing = balanceChanges.find(bc => bc.address === tc.address);
    if (existing) {
      existing.tokenChanges.push(tc);
    }
  }

  return {
    success: sim.err === null,
    error: sim.err ? formatTransactionError(sim.err) : null,
    fee: BigInt(sim.fee ?? 0),
    computeUnits: sim.unitsConsumed ?? 0,
    balanceChanges,
    logs: sim.logs ?? [],
    innerInstructions: sim.innerInstructions ?? [],
  };
}
```

### Token Balance Change Parsing

```typescript
function parseTokenBalanceChanges(
  pre: TokenBalance[] | null,
  post: TokenBalance[] | null,
  accountKeys: string[]
): TokenBalanceChange[] {
  const changes: TokenBalanceChange[] = [];

  // Key by accountIndex — this indexes into the same account keys array
  // used by preBalances/postBalances, so token changes merge correctly
  // with SOL balance changes by address.
  const preMap = new Map(pre?.map(t => [t.accountIndex, t]) ?? []);
  const postMap = new Map(post?.map(t => [t.accountIndex, t]) ?? []);

  const allIndexes = new Set([...preMap.keys(), ...postMap.keys()]);

  for (const accountIndex of allIndexes) {
    const preBal = preMap.get(accountIndex);
    const postBal = postMap.get(accountIndex);
    const preAmount = Number(preBal?.uiTokenAmount.uiAmountString ?? '0');
    const postAmount = Number(postBal?.uiTokenAmount.uiAmountString ?? '0');
    const diff = postAmount - preAmount;

    if (diff !== 0) {
      changes.push({
        address: accountKeys[accountIndex] ?? `Account ${accountIndex}`,
        mint: (postBal ?? preBal)!.mint,
        symbol: '',  // Not available from simulation — look up from token metadata
        change: diff,
        decimals: (postBal ?? preBal)!.uiTokenAmount.decimals,
      });
    }
  }

  return changes;
}
```

---

## Displaying the Preview to Users

### Recommended Preview UI

```
+--------------------------------------------------+
|  Transaction Preview                             |
|--------------------------------------------------|
|  You are sending:                                |
|    1.5 SOL                                       |
|                                                  |
|  Recipient: 7xKX...tG2m                          |
|                                                  |
|  Network fee: 0.000005 SOL                       |
|  Compute units: ~12,400                          |
|                                                  |
|  Your balance after: 3.2 SOL                     |
|                                                  |
|  [Cancel]           [Confirm in Wallet]          |
+--------------------------------------------------+
```

### React Component

```tsx
function TransactionPreviewCard({ preview, onConfirm, onCancel }: {
  preview: TransactionPreview;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!preview.success) {
    return (
      <div role="alert" className="tx-preview-error">
        <h3>Transaction will fail</h3>
        <p>{preview.error}</p>
        <button onClick={onCancel}>Close</button>
      </div>
    );
  }

  const outgoing = preview.balanceChanges.filter(bc => bc.solChange < 0n);
  const incoming = preview.balanceChanges.filter(bc => bc.solChange > 0n);
  const feeSol = lamportsToSol(preview.fee);

  return (
    <div className="tx-preview" aria-live="polite">
      {outgoing.length > 0 && (
        <section>
          <h3>You are sending</h3>
          {outgoing.map(bc => (
            <div key={bc.address}>
              <span>{lamportsToSol(-bc.solChange)} SOL</span>
              {bc.tokenChanges.map(tc => (
                <span key={tc.mint}>
                  {-tc.change} {tc.symbol || shortAddress(tc.mint)}
                </span>
              ))}
            </div>
          ))}
        </section>
      )}

      {incoming.length > 0 && (
        <section>
          <h3>You will receive</h3>
          {incoming.map(bc => (
            <div key={bc.address}>
              <span>{lamportsToSol(bc.solChange)} SOL</span>
              {bc.tokenChanges.map(tc => (
                <span key={tc.mint}>
                  {tc.change} {tc.symbol || shortAddress(tc.mint)}
                </span>
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="tx-details">
        <div>Network fee: {feeSol} SOL</div>
        <div>Compute units: ~{preview.computeUnits.toLocaleString()}</div>
      </section>

      <div className="tx-actions">
        <button onClick={onCancel}>Cancel</button>
        <button onClick={onConfirm} className="primary">
          Confirm in Wallet
        </button>
      </div>
    </div>
  );
}
```

---

## Human-Readable Instruction Decoding

For complex transactions (swaps, multi-instruction), decode the instruction list into human-readable descriptions:

```typescript
import {
  decodeTransferSolInstruction,
  decodeCreateAccountSystemInstruction,
  type IInstruction,
  type TransactionMessage,
} from '@solana/kit';

type DecodedInstruction = {
  programName: string;
  action: string;
  details: string;
};

function decodeInstructions(
  message: TransactionMessage
): DecodedInstruction[] {
  const knownPrograms: Record<string, string> = {
    '11111111111111111111111111111111': 'System Program',
    'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA': 'SPL Token',
    'ComputeBudget111111111111111111111111111111': 'Compute Budget',
    'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL': 'Associated Token Account',
  };

  return message.instructions.map((ix) => {
    const programId = ix.programAddress;
    const programName = knownPrograms[programId] ?? 'Unknown Program';

    if (programName === 'System Program') {
      return decodeSystemInstruction(ix);
    }
    if (programName === 'SPL Token') {
      return decodeTokenInstruction(ix);
    }
    if (programName === 'Compute Budget') {
      return decodeComputeBudgetInstruction(ix);
    }

    return {
      programName,
      action: 'Custom instruction',
      details: `${programName} instruction with ${ix.data?.length ?? 0} bytes`,
    };
  });
}

function decodeSystemInstruction(ix: IInstruction): DecodedInstruction {
  // Try each known System Program instruction decoder
  try {
    const { accounts, data } = decodeTransferSolInstruction(ix);
    return {
      programName: 'System Program',
      action: 'Transfer SOL',
      details: `${lamportsToSol(data.lamports)} SOL to ${shortAddress(accounts.destination)}`,
    };
  } catch {
    // Not a Transfer — try next type
  }

  try {
    const { accounts, data } = decodeCreateAccountSystemInstruction(ix);
    return {
      programName: 'System Program',
      action: 'Create account',
      details: `${shortAddress(accounts.newAccount)} (${lamportsToSol(data.lamports)} SOL)`,
    };
  } catch {
    // Not a CreateAccount — unknown system instruction
  }

  return { programName: 'System Program', action: 'Unknown', details: '' };
}
```

---

## What Phantom Shows vs What dApp Should Show

| What | Phantom shows | dApp should show |
|------|---------------|-----------------|
| Transaction simulation | Automatic, in approval dialog | Yes — BEFORE requesting signature |
| Balance changes | In approval dialog | Yes — in preview card |
| Network fee | In approval dialog (auto-applied) | Yes — estimated from simulation |
| Priority fee | Auto-applied if not set by dApp | Yes — if set manually, show the amount |
| Token-2022 transfer fees | Shown on confirmation screen | Yes — if transferring Token-2022 with fees |
| Permanent delegate warning | Shown for Token-2022 Permanent Delegate | Yes — warn user before signing |
| Interest rate | Shown for Interest-Bearing tokens | Optional — in expanded details |
| Domain branding | From Open Graph tags + favicon | N/A — set `og:title` and `apple-touch-icon` |
| Simulation warning | "This dApp could be malicious" if simulation fails | Prevent by simulating yourself first |
| Lighthouse assertions | May augment tx with assertion instructions | Account for this when checking on-chain tx |

### Avoiding Phantom Simulation Warnings

Phantom shows "This dApp could be malicious" when it cannot accurately simulate. To avoid this:

1. **Limit to one signer** — multi-signer transactions are harder to simulate
2. **Simulate yourself first** — use `simulateTransaction` with `sigVerify: false` and `replaceRecentBlockhash: true` before submitting for signing
3. **Use Address Lookup Tables** — if approaching the 1232-byte size limit, use ALTs instead of stuffing accounts
4. **Split multi-signer flows** — sign with Phantom first via `signTransaction`, then collect other signatures

---

## Anti-Patterns

```typescript
// BAD: Requesting signature without showing a preview
async function sendWithoutPreview() {
  const { signature } = await provider.signAndSendTransaction(tx);
  // User has no idea what they're signing!
}

// GOOD: Simulate first, show preview, then request signature
async function sendWithPreview() {
  const preview = await simulateForPreview(txMessage, payer);
  showPreviewCard(preview);
  // Wait for user to click "Confirm in Wallet"
  // Then request signature
  const { signature } = await provider.signAndSendTransaction(tx);
}
```

```typescript
// BAD: Showing a preview but not checking for simulation failure
const preview = await simulateForPreview(txMessage, payer);
showPreviewCard(preview);
// If preview.success is false, the user sees a broken preview
// and the transaction will fail when they sign

// GOOD: Check simulation result before showing
const preview = await simulateForPreview(txMessage, payer);
if (!preview.success) {
  showSimulationError(preview.error, preview.logs);
  return; // Don't request signature
}
showPreviewCard(preview);
```

---

## Best Practices

- [ ] Always simulate before requesting signature — use `simulateTransaction` with `replaceRecentBlockhash: true` and `sigVerify: false`
- [ ] Show balance changes (SOL + tokens) in human-readable amounts, not raw lamports
- [ ] Look up token symbols from on-chain metadata (or a token registry) — `simulateTransaction` does not return them
- [ ] Show network fee and estimated compute units
- [ ] Show recipient address (truncated with copy-to-clipboard)
- [ ] If simulation fails, show the error and do NOT request signature
- [ ] Decode instructions into human-readable descriptions for complex transactions
- [ ] Refresh simulation if user takes >30 seconds to approve (blockhash may have changed)
- [ ] Use `aria-live="polite"` for preview status announcements
- [ ] Set `og:title` and `apple-touch-icon` on your pages for Phantom dialog branding
- [ ] Structure transactions to avoid Phantom simulation warnings (single signer, simulate first, use ALTs)
