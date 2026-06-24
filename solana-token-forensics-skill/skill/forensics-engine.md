# Token Forensics Engine

Core analysis logic for Solana token forensic investigation.

## Phase 1: Token Safety (Static)

Check fundamental token properties:

```typescript
interface TokenSafety {
  mintAuthority: string | null;    // null = safe, address = DANGER
  freezeAuthority: string | null;  // null = safe, address = DANGER
  supply: bigint;
  decimals: number;
  lpBurned: boolean;
  lpLocked: boolean;
  metadataFrozen: boolean;
}
```

### Signals
- `mintAuthority != null` → Can mint unlimited tokens → HONEYPOT
- `freezeAuthority != null` → Can freeze your wallet → HONEYPOT
- `lpBurned == true` → LP tokens burned → GOOD
- `lpLocked == true` → LP tokens locked → GOOD
- `lpBurned == false && lpLocked == false` → RUG RISK

## Phase 2: Holder Distribution

Analyze who holds the token:

```typescript
interface HolderAnalysis {
  totalHolders: number;
  top10Concentration: number;      // % of supply in top 10
  top20Concentration: number;      // % of supply in top 20
  insiderHolders: InsiderWallet[];
  singleHolderMax: number;         // max % held by one wallet
}
```

### Signals
- `top10Concentration > 50%` → HIGH concentration → RUG RISK
- `singleHolderMax > 20%` → One wallet dominates → RUG RISK
- `totalHolders < 50` → Low adoption → CAUTION
- Insider wallets buying within first 3 slots → INSIDER DETECTED

## Phase 3: Bundle Detection

Detect coordinated buying patterns:

```typescript
interface BundleAnalysis {
  bundlesDetected: Bundle[];
  sniperCount: number;
  insiderBundleCount: number;
  coordinatedBuys: CoordinatedPattern[];
}

interface Bundle {
  slot: number;
  wallets: string[];
  totalAmount: number;
  payer: string;           // often the funder
  timeDeltaMs: number;     // time between first and last buy
}
```

### Detection Algorithm
1. Get all `buy` transactions for token in first 100 slots after creation
2. Group by slot number
3. If 3+ wallets buy in same slot → BUNDLE
4. Check if wallets share same payer (funding wallet)
5. Flag as INSIDER BUNDLE if funding from same source

### Signals
- `sniperCount > 10` → Heavy sniper activity → CAUTION
- `insiderBundleCount > 0` → Insider buying detected → HIGH RISK
- `coordinatedBuys.length > 3` → Multiple coordinated waves → HIGH RISK

## Phase 4: Transaction Timeline

Analyze buy/sell patterns over time:

```typescript
interface TimelineAnalysis {
  firstBuySlot: number;
  firstBuyTime: Date;
  firstBuyer: string;
  liquidityAddSlot: number;
  buyBeforeLiquidity: boolean;    // bought BEFORE liquidity = INSIDER
  peakBuySlot: number;
  dumpStartedSlot: number;
  sellPressure: number;           // sell_volume / buy_volume ratio
}
```

### Critical Pattern: Buy Before Liquidity
If `firstBuySlot < liquidityAddSlot` → buyer knew about token before public → INSIDER

## Phase 5: Risk Score

Combine all signals into 0-100 score:

```typescript
interface RiskScore {
  score: number;           // 0 = safe, 100 = critical
  category: 'SAFE' | 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' | 'CRITICAL';
  breakdown: {
    tokenSafety: number;   // 0-25 points
    holderRisk: number;    // 0-25 points
    bundleRisk: number;    // 0-25 points
    timelineRisk: number;  // 0-25 points
  };
  signals: Signal[];
  recommendation: string;
}
```

### Scoring Weights
| Factor | Weight | Max Points |
|--------|--------|------------|
| Token Safety | 25% | 25 |
| Holder Distribution | 25% | 25 |
| Bundle Activity | 25% | 25 |
| Timeline Analysis | 25% | 25 |

### Categories
- 0-20: SAFE ✅
- 21-40: LOW_RISK 🟢
- 41-60: MEDIUM_RISK 🟡
- 61-80: HIGH_RISK 🟠
- 81-100: CRITICAL 🔴
