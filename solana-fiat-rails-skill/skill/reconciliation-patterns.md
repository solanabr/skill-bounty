# Reconciliation Patterns

Matching on-chain Solana settlements to off-chain fiat payouts. Covers webhook idempotency, state machine design, drift detection, and the reconciliation job pattern.

This file applies to both Nigeria and Brazil integrations. Read [nigeria-rails.md](nigeria-rails.md) or [brazil-pix.md](brazil-pix.md) for provider-specific webhook verification details.

---

## The Core Problem

A USDC transfer lands on-chain. You need to pay out NGN or BRL. Between on-chain confirmation and fiat settlement confirmation, you have at least three systems that can fail independently:

```
Solana tx confirmed
       ↓
Payout API called    ← can fail: network error, rate limit, insufficient balance
       ↓
Provider accepts     ← can fail: validation error, duplicate reference
       ↓
Interbank settlement ← can take 0–24 hours (Nigeria) or 0–10 seconds (Brazil PIX)
       ↓
Webhook delivered    ← can fail: your server down, cert error, firewall
       ↓
Your DB updated      ← can fail: write error, transaction rollback
       ↓
Reconciled ✓
```

Any of these can succeed while the next step fails. Without explicit state tracking, you get silent drift.

---

## Payout State Machine

Every payout must move through explicit states. Store the state in your DB, not just the provider's status.

```typescript
type PayoutState =
  | 'PENDING_ONCHAIN'         // waiting for Solana tx to be finalized
  | 'ONCHAIN_CONFIRMED'       // Solana tx finalized, fiat payout not yet initiated
  | 'PAYOUT_INITIATED'        // API call made, reference stored
  | 'PAYOUT_ACCEPTED'         // provider accepted the instruction
  | 'PAYOUT_SETTLED'          // provider confirmed fiat reached recipient
  | 'PAYOUT_FAILED'           // provider returned failure
  | 'PAYOUT_REVERSED'         // settled but subsequently reversed
  | 'MANUAL_REVIEW';           // flagged for human intervention

interface PayoutRecord {
  id: string;
  userId: string;
  amountUSDC: string;         // on-chain amount
  amountFiat: string;         // expected fiat (NGN or BRL)
  fiatCurrency: 'NGN' | 'BRL';
  solanaTxSignature: string;
  solanaSlotConfirmed?: number;
  providerReference: string;  // your idempotency key sent to provider
  providerTransactionId?: string;  // provider's own ID for the transaction
  state: PayoutState;
  stateUpdatedAt: Date;
  failureReason?: string;
  webhookReceivedAt?: Date;
  settledAt?: Date;
  createdAt: Date;
}
```

### State Transitions

```typescript
async function transitionPayout(
  payoutId: string,
  newState: PayoutState,
  metadata?: Partial<PayoutRecord>
): Promise<void> {
  const payout = await db.payouts.findOne({ where: { id: payoutId } });
  if (!payout) throw new Error(`Payout ${payoutId} not found`);

  // Enforce valid transitions — catch bugs early
  const validTransitions: Record<PayoutState, PayoutState[]> = {
    PENDING_ONCHAIN:      ['ONCHAIN_CONFIRMED', 'MANUAL_REVIEW'],
    ONCHAIN_CONFIRMED:    ['PAYOUT_INITIATED', 'MANUAL_REVIEW'],
    PAYOUT_INITIATED:     ['PAYOUT_ACCEPTED', 'PAYOUT_FAILED', 'MANUAL_REVIEW'],
    PAYOUT_ACCEPTED:      ['PAYOUT_SETTLED', 'PAYOUT_FAILED', 'PAYOUT_REVERSED', 'MANUAL_REVIEW'],
    PAYOUT_SETTLED:       ['PAYOUT_REVERSED'],  // only valid reverse after settlement
    PAYOUT_FAILED:        ['PAYOUT_INITIATED', 'MANUAL_REVIEW'],  // allow retry
    PAYOUT_REVERSED:      ['MANUAL_REVIEW'],
    MANUAL_REVIEW:        Object.keys({} as Record<PayoutState, unknown>) as PayoutState[],
  };

  if (!validTransitions[payout.state].includes(newState)) {
    throw new Error(
      `Invalid transition: ${payout.state} → ${newState} for payout ${payoutId}`
    );
  }

  await db.payouts.update(
    { state: newState, stateUpdatedAt: new Date(), ...metadata },
    { where: { id: payoutId } }
  );

  // Emit event for audit log
  await db.payoutAuditLog.create({
    payoutId,
    fromState: payout.state,
    toState: newState,
    metadata: JSON.stringify(metadata ?? {}),
    timestamp: new Date(),
  });
}
```

---

## Idempotency

### Generating Idempotency Keys

```typescript
function generatePayoutReference(
  userId: string,
  batchId: string,
  sequence: number
): string {
  // Format: {userId}-{batchId}-{seq}
  // Must be unique per payout, deterministic from inputs, storable before API call
  return `${userId}-${batchId}-${sequence.toString().padStart(4, '0')}`;
}
```

**Rules:**
1. Generate the reference and write it to your DB before calling the provider API.
2. If the API call fails with a network error or timeout, query status by reference before generating a new one.
3. If the provider returns "duplicate reference", look up your existing record — this is not an error, it's confirmation the original was received.
4. Never generate references from timestamps alone — clock skew or retry within the same millisecond creates duplicates.

### Idempotent Webhook Handler Pattern

```typescript
async function processProviderWebhook(
  eventType: string,
  reference: string,
  providerTransactionId: string,
  rawPayload: object
): Promise<void> {
  // Write-then-check: prevents TOCTOU race in concurrent webhook deliveries
  let event: WebhookEvent;
  try {
    event = await db.webhookEvents.create({
      reference,
      eventType,
      providerTransactionId,
      rawPayload: JSON.stringify(rawPayload),
      processedAt: null,
    });
  } catch (err: any) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      // Already received — safe to return 200 without processing
      return;
    }
    throw err;
  }

  try {
    await applyWebhookEffect(eventType, reference, providerTransactionId);
    await db.webhookEvents.update(
      { processedAt: new Date() },
      { where: { id: event.id } }
    );
  } catch (err) {
    // Mark as failed for dead-letter queue pickup
    await db.webhookEvents.update(
      { failedAt: new Date(), error: String(err) },
      { where: { id: event.id } }
    );
    throw err; // re-throw so provider retries
  }
}
```

The unique constraint on `(reference, eventType)` in `webhookEvents` is your deduplication mechanism. Create the index:

```sql
CREATE UNIQUE INDEX idx_webhook_events_ref_type
  ON webhook_events (reference, event_type);
```

---

## Reconciliation Job

Run this on a schedule (every 15 minutes for active batches, every hour for aged records) to detect payouts that fell through the cracks.

```typescript
async function reconciliationJob(): Promise<void> {
  const stuck = await db.payouts.findAll({
    where: {
      state: ['PAYOUT_INITIATED', 'PAYOUT_ACCEPTED'],
      stateUpdatedAt: { [Op.lt]: new Date(Date.now() - 30 * 60 * 1000) }, // stuck > 30min
    },
  });

  for (const payout of stuck) {
    await reconcileSinglePayout(payout);
  }
}

async function reconcileSinglePayout(payout: PayoutRecord): Promise<void> {
  let providerStatus: 'SUCCESS' | 'FAILED' | 'PENDING';

  try {
    if (payout.fiatCurrency === 'NGN') {
      providerStatus = await checkMonnifyStatus(payout.providerReference);
    } else {
      providerStatus = await checkPixStatus(payout.providerReference);
    }
  } catch (err) {
    console.error(`Status check failed for ${payout.id}:`, err);
    return; // retry next cycle
  }

  if (providerStatus === 'SUCCESS' && payout.state !== 'PAYOUT_SETTLED') {
    await transitionPayout(payout.id, 'PAYOUT_SETTLED', {
      settledAt: new Date(),
    });
    console.log(`Reconciled: payout ${payout.id} was settled at provider but webhook missed`);
    return;
  }

  if (providerStatus === 'FAILED') {
    await transitionPayout(payout.id, 'PAYOUT_FAILED', {
      failureReason: 'Detected via reconciliation poll — provider marked failed',
    });
    return;
  }

  // Still PENDING after 4 hours → escalate
  const ageHours = (Date.now() - payout.stateUpdatedAt.getTime()) / 3_600_000;
  if (ageHours > 4) {
    await transitionPayout(payout.id, 'MANUAL_REVIEW', {
      failureReason: `Pending > 4h at provider. Manual intervention required.`,
    });
    await alertOps(payout.id, `Payout ${payout.id} stuck for ${ageHours.toFixed(1)}h`);
  }
}
```

---

## On-Chain Confirmation Before Payout

Never initiate a fiat payout against a Solana transaction that hasn't reached finalized commitment. Transactions can be dropped or forked before that point.

```typescript
import { Connection, PublicKey } from '@solana/web3.js';

async function waitForFinalizedConfirmation(
  connection: Connection,
  signature: string,
  maxRetries = 30,
  delayMs = 2000
): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    const status = await connection.getSignatureStatus(signature, {
      searchTransactionHistory: true,
    });

    const confirmationStatus = status?.value?.confirmationStatus;

    if (confirmationStatus === 'finalized') {
      const err = status?.value?.err;
      if (err) throw new Error(`Transaction finalized with error: ${JSON.stringify(err)}`);
      return; // safe to proceed with payout
    }

    if (status?.value?.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(status.value.err)}`);
    }

    await new Promise(r => setTimeout(r, delayMs));
  }

  throw new Error(`Transaction ${signature} did not reach finalized in ${maxRetries * delayMs}ms`);
}
```

**Or use Helius webhooks** (preferred in production — avoids polling):

```typescript
// Register a Helius enhanced webhook for transaction confirmation
// POST https://api.helius.xyz/v0/webhooks?api-key={key}
// {
//   "webhookURL": "https://yourapp.com/webhooks/solana",
//   "transactionTypes": ["ANY"],
//   "accountAddresses": ["your-program-or-wallet-address"],
//   "webhookType": "enhanced",
//   "commitment": "finalized"
// }

async function handleHeliusWebhook(req: Request, res: Response) {
  const txs = req.body as HeliusTransaction[];
  for (const tx of txs) {
    const payout = await db.payouts.findOne({
      where: { solanaTxSignature: tx.signature, state: 'PENDING_ONCHAIN' },
    });
    if (!payout) continue;

    if (tx.type === 'TRANSFER' && !tx.transactionError) {
      await transitionPayout(payout.id, 'ONCHAIN_CONFIRMED', {
        solanaSlotConfirmed: tx.slot,
      });
      await initiateFiatPayout(payout); // now safe to pay out
    }
  }
  return res.status(200).json({ ok: true });
}
```

---

## Drift Detection Report

Run daily to surface gaps between your DB state and what providers report.

```typescript
async function generateDriftReport(dateRange: { start: Date; end: Date }) {
  // Find all payouts that your DB thinks are settled
  const dbSettled = await db.payouts.findAll({
    where: {
      state: 'PAYOUT_SETTLED',
      settledAt: { [Op.between]: [dateRange.start, dateRange.end] },
    },
  });

  const drifted: PayoutRecord[] = [];

  for (const payout of dbSettled) {
    // Re-query provider to confirm settlement is still valid
    const providerStatus = payout.fiatCurrency === 'NGN'
      ? await checkMonnifyStatus(payout.providerReference)
      : await checkPixStatus(payout.providerReference);

    if (providerStatus !== 'SUCCESS') {
      drifted.push(payout);
      console.error(
        `DRIFT: Payout ${payout.id} is PAYOUT_SETTLED in DB but provider reports ${providerStatus}`
      );
    }
  }

  return {
    checked: dbSettled.length,
    drifted: drifted.length,
    driftedIds: drifted.map(p => p.id),
  };
}
```

---

## Dead-Letter Queue for Failed Webhooks

```typescript
// Process webhooks that failed initial processing
async function replayDeadLetterWebhooks(): Promise<void> {
  const failed = await db.webhookEvents.findAll({
    where: {
      processedAt: null,
      failedAt: { [Op.lt]: new Date(Date.now() - 5 * 60 * 1000) }, // at least 5min ago
      retryCount: { [Op.lt]: 5 },
    },
  });

  for (const event of failed) {
    try {
      const payload = JSON.parse(event.rawPayload);
      await applyWebhookEffect(event.eventType, event.reference, event.providerTransactionId);
      await db.webhookEvents.update(
        { processedAt: new Date() },
        { where: { id: event.id } }
      );
    } catch (err) {
      await db.webhookEvents.increment('retryCount', { where: { id: event.id } });
      if (event.retryCount >= 4) {
        await alertOps(event.reference, `Webhook DLQ exhausted after 5 attempts`);
      }
    }
  }
}
```

---

## Audit Trail Queries

Useful queries for debugging reconciliation issues.

```sql
-- Find payouts where webhook was received but state never updated
SELECT p.id, p.state, p.stateUpdatedAt, we.processedAt
FROM payouts p
JOIN webhook_events we ON we.reference = p.providerReference
WHERE we.processedAt IS NOT NULL
  AND p.state NOT IN ('PAYOUT_SETTLED', 'PAYOUT_REVERSED')
  AND we.eventType IN ('SUCCESSFUL_DISBURSEMENT', 'transfer.success');

-- Find payouts with no corresponding on-chain record
SELECT p.id, p.solanaTxSignature, p.state
FROM payouts p
WHERE p.solanaTxSignature NOT IN (
  SELECT signature FROM solana_confirmed_transactions
);

-- Drift summary by day
SELECT DATE(settledAt) as day, COUNT(*) as total,
       SUM(CASE WHEN state = 'PAYOUT_SETTLED' THEN 1 ELSE 0 END) as settled,
       SUM(CASE WHEN state = 'PAYOUT_FAILED' THEN 1 ELSE 0 END) as failed,
       SUM(CASE WHEN state = 'MANUAL_REVIEW' THEN 1 ELSE 0 END) as needs_review
FROM payouts
GROUP BY DATE(settledAt)
ORDER BY day DESC;
```
