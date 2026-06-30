# Priority Fee UX

Priority fee estimation, display, and user-facing UX patterns. Covers when to let Phantom handle fees, when to set them manually, congestion indicators, fee tier selection UI, and Jito tips for time-sensitive transactions.

---

## Priority Fee Fundamentals

| Concept | Value | Unit |
|---------|-------|------|
| Base fee | 5,000 lamports per signature | Fixed |
| Priority fee | `computeUnitPrice * computeUnitsConsumed / 1,000,000` | Variable (lamports) |
| Compute unit limit | Default 200,000 per instruction (if not set) | Compute units |
| Max compute per tx | 1,400,000 | Compute units |
| Total blockspace | 48,000,000 | Compute units |

**Total fee = base fee + priority fee.** The base fee is always charged. The priority fee is optional but affects transaction landing probability during congestion.

---

## Phantom Auto-Handles Priority Fees

Phantom automatically calculates and applies priority fees to dApp-generated transactions when ALL of these conditions are met:

1. Transaction does not already have signatures present
2. Transaction does not have existing `computeUnitBudget` or `computeUnitLimit` instructions
3. After adding fees, the transaction is still under the 1232-byte limit

### When to Let Phantom Handle Fees

| Scenario | Let Phantom handle? | Why |
|----------|-------------------|-----|
| Standard transfers | Yes | Simple, no urgency, Phantom optimizes |
| Token swaps (non-urgent) | Yes | Phantom's estimate is sufficient |
| NFT mints (non-competitive) | Yes | No congestion advantage needed |
| Staking/unstaking | Yes | Not time-sensitive |
| **Competitive NFT mints** | **No** | Need precise control for landing |
| **Arbitrage/liquidation** | **No** | Time-critical, need Jito bundles |
| **MEV-sensitive swaps** | **No** | Need precise priority fee + Jito tip |
| **Transactions with custom CU limit** | **No** | You're already setting ComputeBudget instructions |

> **Phantom recommendation**: "We highly discourage setting priority fees yourself as it often surfaces unnecessary complexity to end-users." Let Phantom handle it unless you have a specific reason.

---

## Manual Priority Fee Estimation

### Using Standard RPC: `getRecentPrioritizationFees`

```typescript
import { createSolanaRpc } from '@solana/kit';

const rpc = createSolanaRpc('https://api.mainnet.solana.com');

async function estimatePriorityFee(
  rpc: Rpc<SolanaRpcApi>,
  contestedAccounts?: string[]
): Promise<number> {
  // Get recent fee samples (last 150 blocks)
  const fees = await rpc.getRecentPrioritizationFees(contestedAccounts).send();

  if (fees.length === 0) return 1_000; // Fallback: 1,000 micro-lamports

  // Sort and take median + 20% buffer
  const sorted = fees.map(f => Number(f.prioritizationFee)).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return Math.ceil(median * 1.2);
}
```

### Using Helius: `getPriorityFeeEstimate` (Recommended)

Helius provides percentile-based fee estimates — more accurate than manual calculation:

```typescript
async function getHeliusPriorityFee(
  apiKey: string,
  accountKeys: string[],
  priorityLevel: 'Min' | 'Low' | 'Medium' | 'High' | 'VeryHigh' = 'Medium'
): Promise<{
  estimate: number;
  allLevels?: Record<string, number>;
}> {
  const response = await fetch(`https://mainnet.helius-rpc.com/?api-key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getPriorityFeeEstimate',
      params: [{
        accountKeys,
        options: {
          priorityLevel,
          includeAllPriorityFeeLevels: true,
        },
      }],
    }),
  });

  const { result } = await response.json();
  return {
    estimate: result.priorityFeeEstimate,
    allLevels: result.priorityFeeLevels,
  };
}
```

### Fee Level Guidelines

| Level | Percentile | Typical fee (micro-lamports/CU) | Expected landing time | Use case |
|-------|-----------|-------------------------------|---------------------|----------|
| `Min` | 0-20th | 0-1,000 | Several slots | Non-urgent, background txs |
| `Low` | 20-40th | 1,000-10,000 | 1-2 slots | Standard transfers |
| `Medium` | 40-60th | 10,000-100,000 | Next slot usually | **Recommended default** — swaps, NFTs |
| `High` | 60-80th | 100,000-500,000 | Next slot likely | Time-sensitive operations |
| `VeryHigh` | 80-95th | 500,000-1,000,000 | Next slot almost guaranteed | Critical timing |
| `UnsafeMax` | 100th | 1,000,000+ | May pay 10-100x normal | Extreme urgency only |

---

## Setting Priority Fees on Transactions

### Using @solana/kit

```typescript
import {
  setTransactionMessageComputeUnitLimit,
  setTransactionMessageComputeUnitPrice,
} from '@solana/kit';

// Step 1: Set compute unit limit (close to actual usage, not default 200K)
const withLimit = setTransactionMessageComputeUnitLimit(50_000, transactionMessage);

// Step 2: Set priority fee (micro-lamports per compute unit)
const withPriorityFee = setTransactionMessageComputeUnitPrice(
  BigInt(estimatedFee),
  withLimit
);
```

### Using @solana/web3.js (legacy)

```typescript
import { ComputeBudgetProgram } from '@solana/web3.js';

const instructions = [
  ComputeBudgetProgram.setComputeUnitLimit({ units: 50_000 }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: estimatedFee }),
  // ... your actual instructions
];

const transaction = new Transaction().add(...instructions);
```

---

## Fee Tier Selection UI

For time-sensitive transactions, let users choose their priority level:

```tsx
function PriorityFeeSelector({
  feeLevels,
  onSelect,
  defaultLevel = 'Medium',
}: {
  feeLevels: Record<string, number>;
  onSelect: (level: string, fee: number) => void;
  defaultLevel?: string;
}) {
  const [selected, setSelected] = useState(defaultLevel);

  const tiers = [
    { level: 'Low', label: 'Slow (cheaper)', desc: 'May take a few slots' },
    { level: 'Medium', label: 'Standard (recommended)', desc: 'Usually next slot' },
    { level: 'High', label: 'Fast (more expensive)', desc: 'Next slot likely' },
  ];

  return (
    <fieldset className="fee-selector">
      <legend>Transaction speed</legend>
      {tiers.map(({ level, label, desc }) => (
        <label key={level}>
          <input
            type="radio"
            name="priority"
            value={level}
            checked={selected === level}
            onChange={() => {
              setSelected(level);
              onSelect(level, feeLevels[level.toLowerCase()] ?? 0);
            }}
          />
          <span className="tier-label">{label}</span>
          <span className="tier-desc">{desc}</span>
          <span className="tier-fee">
            ~{formatSol(feeLevels[level.toLowerCase()] ?? 0)} SOL
          </span>
        </label>
      ))}
    </fieldset>
  );
}
```

### Congestion Indicator

```tsx
function CongestionIndicator({ feeLevels }: { feeLevels: Record<string, number> }) {
  const mediumFee = feeLevels.medium ?? 0;
  const congestion = mediumFee > 500_000 ? 'high'
    : mediumFee > 100_000 ? 'medium'
    : 'low';

  return (
    <div className={`congestion-indicator congestion-${congestion}`}>
      <span className="dot" />
      {congestion === 'low' && 'Network: Not congested'}
      {congestion === 'medium' && 'Network: Moderate traffic'}
      {congestion === 'high' && 'Network: Congested — higher fees recommended'}
    </div>
  );
}
```

---

## Fee Breakdown Display

Show users the total cost before they sign:

```tsx
function FeeBreakdown({
  baseFee,
  priorityFee,
  computeUnits,
}: {
  baseFee: bigint;
  priorityFee: bigint;
  computeUnits: number;
}) {
  const total = baseFee + priorityFee;

  return (
    <div className="fee-breakdown">
      <div className="fee-row">
        <span>Base fee</span>
        <span>{lamportsToSol(baseFee)} SOL</span>
      </div>
      {priorityFee > 0n && (
        <div className="fee-row">
          <span>Priority fee</span>
          <span>{lamportsToSol(priorityFee)} SOL</span>
        </div>
      )}
      <div className="fee-row total">
        <span>Total network fee</span>
        <span>{lamportsToSol(total)} SOL</span>
      </div>
      <div className="fee-row secondary">
        <span>Compute units</span>
        <span>~{computeUnits.toLocaleString()}</span>
      </div>
    </div>
  );
}
```

---

## Jito Tips for Time-Sensitive Transactions

For transactions that MUST land (arbitrage, competitive mints, liquidations), use Jito bundles instead of standard priority fees:

```typescript
const JITO_TIP_ACCOUNTS = [
  '4ACfpUFoaSD9bfPdeu6DBt89gB6ENTeHBXCAi87NhDEE',
  'D2L6yPZ2FmmmTKPgzaMKdhu6EWZcTpLy1Vhx8uvZe7NZ',
  '9bnz4RShgq1gAnLnZbP8kbgBg1kEmcJBYQq3gQbmnSta',
  '5VY91ws6B2hMmBFRsXkoAAdsPHBJwRfBht4DXox3xkwn',
  '2nyhqdwKcJZR2vcqCyrYsaPVdAnFoJjiksCXJ7hfEYgD',
];

function getRandomTipAccount(): string {
  return JITO_TIP_ACCOUNTS[Math.floor(Math.random() * JITO_TIP_ACCOUNTS.length)];
}

// Minimum tip: 0.0002 SOL (200,000 lamports) for dual routing
const MIN_TIP_LAMPORTS = 200_000n;
```

### Building a Transaction with Jito Tip

```typescript
import {
  address,
  createTransactionMessage,
  appendTransactionMessageInstructions,
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
  getTransferSolInstruction,
  pipe,
} from '@solana/kit';

const transactionMessage = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => appendTransactionMessageInstructions([
    // 1. Set compute unit limit
    getSetComputeUnitLimitInstruction({ units: 100_000 }),
    // 2. Set priority fee
    getSetComputeUnitPriceInstruction({ microLamports: 200_000 }),
    // 3. Your actual instructions
    // yourInstruction,
    // 4. Jito tip (transfer to random tip account)
    getTransferSolInstruction({
      source: payerAddress,
      destination: address(getRandomTipAccount()),
      amount: MIN_TIP_LAMPORTS,
    }),
  ], m),
);
```

### When to Use Jito vs Standard Priority Fees

| Scenario | Use | Why |
|----------|-----|-----|
| Standard user transactions | Regular priority fees | Sufficient, simpler, no tip needed |
| Competitive NFT mint | Jito bundle | MEV protection, fast landing |
| Arbitrage / liquidation | Jito bundle | Atomic execution, revert protection |
| Multiple txs that must execute atomically | Jito bundle | Cross-transaction atomicity |
| Telegram trading bots | Jito bundle | MEV protection, low latency |

---

## Refresh Strategy

Priority fee estimates change every slot (~400ms). For UX:

| User action | Refresh frequency |
|------------|-------------------|
| Browsing dApp (no tx pending) | Don't estimate — let Phantom handle |
| Preparing a transaction | Estimate once when tx is built |
| User reviewing preview | Refresh if >10 seconds since last estimate |
| User selected "High" priority | Don't auto-downgrade — respect user choice |
| Transaction dropped | Re-estimate and suggest higher tier |

```typescript
async function refreshFeeIfNeeded(
  lastEstimate: { fee: number; timestamp: number } | null,
  rpc: Rpc<SolanaRpcApi>
): Promise<number> {
  if (lastEstimate && Date.now() - lastEstimate.timestamp < 10_000) {
    return lastEstimate.fee; // Still fresh
  }
  const fee = await estimatePriorityFee(rpc);
  return fee;
}
```

---

## Anti-Patterns

```typescript
// BAD: Setting priority fee when Phantom would handle it better
const tx = new Transaction().add(
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
  SystemProgram.transfer({ ... })
);
// Phantom can't auto-optimize because you set the fee yourself

// GOOD: Let Phantom handle for standard transactions
const tx = new Transaction().add(
  SystemProgram.transfer({ ... })
);
// Phantom auto-applies optimal priority fee at signing time
```

```typescript
// BAD: Setting compute unit limit to default 200K without estimating
ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 });
// You're paying priority fee on 200K CUs when you only need 20K

// GOOD: Simulate first, set limit close to actual usage
const simulation = await rpc.simulateTransaction(tx).send();
const actualCU = simulation.value.unitsConsumed ?? 200_000;
ComputeBudgetProgram.setComputeUnitLimit({ units: Math.ceil(actualCU * 1.1) });
// 10% buffer for variance
```

---

## Best Practices

- [ ] Let Phantom auto-handle priority fees for standard transactions — don't set them unless necessary
- [ ] Use Helius `getPriorityFeeEstimate` with `accountKeys` for program-specific fee estimates
- [ ] Set `computeUnitLimit` close to actual usage (simulate first, add 10% buffer)
- [ ] Show fee breakdown (base + priority) in the transaction preview
- [ ] For time-sensitive txs, provide a fee tier selector (Low/Medium/High)
- [ ] Show network congestion indicator (low/medium/high) based on median fee
- [ ] Refresh fee estimates if user takes >10 seconds to approve
- [ ] Use Jito bundles + tips for competitive/arbitrage scenarios (min 0.0002 SOL tip)
- [ ] Never set `UnsafeMax` priority level for user transactions — can cost 100x normal
- [ ] When using Jito, set `skipPreflight: true` and `maxRetries: 0` (implement your own retry)
