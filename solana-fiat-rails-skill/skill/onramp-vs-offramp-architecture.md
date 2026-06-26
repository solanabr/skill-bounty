# On-Ramp vs Off-Ramp Architecture

System design for bridging Solana stablecoins (USDC/USDG) to local fiat rails. Covers both directions, float account management, FX risk, and the sequencing decisions that determine whether your integration is safe under failure.

---

## Direction Definitions

| Direction | Flow | Use Case |
|-----------|------|----------|
| **Off-ramp** | USDC on-chain → local fiat (NGN/BRL) | Vendor payouts, rider earnings, freelancer payments |
| **On-ramp** | Local fiat → USDC on-chain | User deposit, top-up, buying on-chain assets |

These are operationally asymmetric. Off-ramp is typically simpler because you control the payout. On-ramp involves waiting for incoming funds before minting or releasing on-chain assets — more risk of the funds never arriving.

---

## Off-Ramp Architecture

### Standard Flow

```
User triggers withdrawal
        │
        ▼
1. Validate: KYC tier, amount limits, sanctions screen
        │
        ▼
2. Lock USDC on-chain (escrow or burn, depending on model)
        │
        ▼
3. Record payout intent → DB (state: PENDING_ONCHAIN)
        │
        ▼
4. Wait for Solana finality (finalized commitment)
        │
        ▼
5. Generate idempotency reference, write to DB
        │
        ▼
6. Call provider payout API (Monnify/Paystack/PIX)
        │
        ▼
7. Update state → PAYOUT_INITIATED
        │
        ▼
8. Provider webhook received → PAYOUT_SETTLED
        │
        ▼
9. Reconciliation job confirms → done
```

### Critical Sequencing Rule

Step 2 (lock on-chain) must happen before step 6 (trigger fiat payout). If you trigger the fiat payout and the on-chain lock fails, you've sent money with no corresponding asset secured.

Similarly, step 4 (wait for Solana finality) must happen before step 6. A tx that isn't finalized can still be dropped.

### Escrow vs Burn Model

| Model | Mechanic | Best For |
|-------|---------|----------|
| **Escrow** | Lock USDC in a program-owned account until fiat confirmed | Most use cases — assets are recoverable on failure |
| **Burn** | Burn USDC (for canonical bridges) | When using a bridged stablecoin with a canonical mint |
| **Custodial float** | Hold USDC in your own wallet, use float for payouts | Simplest to implement, centralised, requires trust |

For most product builders starting out: **custodial float is fine**, provided you're transparent about it. Don't over-engineer a burn mechanism when your volume doesn't justify it.

### Custodial Float Off-Ramp

```
                    Your Platform
   ┌────────────────────────────────────────────┐
   │                                            │
   │   User USDC wallet ──deposits──► Your USDC float wallet   │
   │                                      │     │
   │                                      ▼     │
   │                              Float conversion:             │
   │                              USDC → NGN at current rate   │
   │                                      │     │
   │                                      ▼     │
   │                              NGN float ──► Monnify wallet  │
   │                                            │
   └────────────────────────────────────────────┘
                                         │
                                         ▼
                                  User's bank account (NGN)
```

**Float management rules:**
- Keep NGN/BRL float sized to expected 24h payout volume × 1.5 safety buffer
- Rebalance daily: if float drops below 50% of 24h average, trigger top-up
- Never hold more than 7 days of volume in NGN/BRL — FX exposure compounds

---

## On-Ramp Architecture

### Standard Flow

```
User initiates deposit
        │
        ▼
1. Generate unique payment reference / virtual account / PIX charge
        │
        ▼
2. Display payment details to user (bank account number, PIX QR, etc.)
        │
        ▼
3. Wait for provider webhook confirming receipt of fiat
        │
        ▼
4. Verify amount matches expected (within tolerance)
        │
        ▼
5. Credit on-chain: transfer USDC from float to user wallet
        │
        ▼
6. Confirm on-chain tx, update user balance
```

### On-Ramp Risk Points

**Amount mismatch:** User sends less than required (or more). Decide your policy upfront:
- Partial payment: refund or credit proportionally (more complex)
- Overpayment: credit full amount and refund excess (simpler)
- Wrong reference: you receive funds but can't identify the sender → hold in suspense account, contact user

**Timing:** User may not pay for hours or days after generating the reference. Set expiry on the payment reference (e.g., 30 minutes for PIX, 24 hours for bank transfer). After expiry, mark the payment request as cancelled — do not credit if funds arrive after expiry without re-verification.

```typescript
interface OnRampIntent {
  id: string;
  userId: string;
  expectedAmountFiat: string;
  expectedAmountUSDC: string;  // locked rate at intent creation time
  fxRateLockedAt: Date;
  fxRateExpiresAt: Date;       // if funds arrive after this, re-price
  paymentReference: string;    // your unique reference sent to provider
  state: 'AWAITING_PAYMENT' | 'PAYMENT_RECEIVED' | 'ONCHAIN_CREDITED' | 'EXPIRED' | 'REFUNDED';
  expiresAt: Date;
}
```

### FX Rate Locking

For on-ramp, you quote a USDC amount for a given fiat deposit. The rate you quote must be honoured (or you build in a slippage tolerance the user accepts).

```typescript
async function createOnRampIntent(
  userId: string,
  amountFiat: number,
  currency: 'NGN' | 'BRL'
): Promise<OnRampIntent> {
  // Fetch live USDC rate — use an aggregator (Jupiter, 1DEX, or a CEX API)
  const rate = await getUSDCFiatRate(currency);

  const amountUSDC = (amountFiat / rate.price) * (1 - 0.01); // 1% buffer for rate movement

  const intent: OnRampIntent = {
    id: generateId(),
    userId,
    expectedAmountFiat: amountFiat.toFixed(2),
    expectedAmountUSDC: amountUSDC.toFixed(6),
    fxRateLockedAt: new Date(),
    fxRateExpiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 min rate lock
    paymentReference: generatePaymentReference(userId),
    state: 'AWAITING_PAYMENT',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour to pay
  };

  await db.onRampIntents.create(intent);
  return intent;
}
```

---

## Float Account Management

### Monitoring Float Health

```typescript
interface FloatSnapshot {
  currency: 'NGN' | 'BRL' | 'USDC';
  balance: number;
  threshold24hVolume: number;    // average of last 7 days' 24h volume
  healthRatio: number;           // balance / threshold24hVolume
  status: 'HEALTHY' | 'LOW' | 'CRITICAL';
}

async function getFloatHealth(currency: 'NGN' | 'BRL'): Promise<FloatSnapshot> {
  const balance = await getProviderBalance(currency); // query your provider wallet
  const avg24h = await getAverage24hVolume(currency);

  const healthRatio = balance / (avg24h * 1.5);

  return {
    currency,
    balance,
    threshold24hVolume: avg24h,
    healthRatio,
    status: healthRatio > 1 ? 'HEALTHY' : healthRatio > 0.5 ? 'LOW' : 'CRITICAL',
  };
}
```

### Float Rebalancing

Rebalancing is moving USDC → NGN/BRL (to refill fiat float) or NGN/BRL → USDC (to reduce FX exposure). In practice this means:

- **Nigeria:** OTC desks or P2P platforms (most builders use a fixed OTC partner). Rates vary; build in monitoring.
- **Brazil:** Licensed exchanges (Mercado Bitcoin, Foxbit, Binance Brazil) or PSP-native conversion features.

This rebalancing is **not covered by this skill** (it's an OTC/exchange operation, not a payment rail integration). Flag it as a dependency in your architecture and ensure your ops team has a runbook for it.

---

## Architecture Patterns by Product Type

### Vendor/Rider Payout Platform

- Off-ramp focused
- Trigger: batch job (daily/weekly) or event-driven (ride completion)
- Pattern: bulk disbursement API (Monnify batch or Paystack bulk transfer)
- State machine: critical — many payouts in flight simultaneously
- Reconciliation: daily automated + weekly manual spot-check

### Checkout / E-commerce On-Ramp

- On-ramp focused
- Trigger: user initiates purchase in local currency
- Pattern: dynamic QR (PIX) or virtual account (Nigeria) per order
- State machine: per-order state; simpler than bulk payout
- Timeout handling: critical — orders expire, references must too

### Hybrid (Exchange / Wallet App)

- Both directions
- Float management is the primary operational challenge
- Two separate state machines (one per direction) that share the float pool
- Requires real-time float monitoring and automated rebalancing triggers
- Compliance burden is highest here — most likely to need a licensed partner

---

## Failure Modes by Architecture Layer

| Layer | Failure | Consequence | Mitigation |
|-------|---------|-------------|------------|
| Solana | Tx dropped before finality | Float locked, fiat not sent | Wait for finalized; use Helius webhooks |
| Solana | RPC node returns stale data | Incorrect tx status | Use two independent RPC providers |
| Provider API | Timeout | Unknown payout status | Store reference before call; query before retry |
| Provider API | Insufficient balance | Payout blocked | Float health monitoring + alerts |
| Webhook | Delivery failure | State stuck in PAYOUT_ACCEPTED | Reconciliation job + dead-letter queue |
| FX | Rate moves > tolerance | On-ramp credits wrong USDC amount | Rate lock window + slippage tolerance |
| Float | Over-exposure | NGN/BRL devaluation hits P&L | Maximum float size caps + rebalancing triggers |
