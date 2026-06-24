# Incident Response

Use this file when payments are failing, stuck, duplicated, miscredited, exploited, or customer-impacting.

## First 15 Minutes

1. Freeze the blast radius.
   - Pause customer-impacting fulfillment if double-credit or wrong-asset risk exists.
   - Keep payment acceptance running only if the failure is isolated and understood.
2. Preserve evidence.
   - Export affected order IDs, signatures, references, webhook deliveries, worker logs, and deployment SHA.
3. Classify incident type.
   - Webhook delivery failure.
   - RPC/indexer lag.
   - Duplicate credit.
   - Wrong mint/token program.
   - Wrong recipient.
   - Refund or payout mistake.
   - Wallet-risk or sanctions escalation.
4. Name an owner for customer support, engineering, and treasury.

## Triage Matrix

| Incident | Severity | Immediate action |
|---|---|---|
| Double credit or fulfillment without confirmed payment | High | Pause fulfillment, lock affected orders, reconcile signatures |
| Wrong recipient or wrong mint accepted | High | Pause affected flow, identify loss, escalate treasury/legal as needed |
| Webhook delayed but RPC verifies payments | Medium | Switch to polling fallback, process backlog idempotently |
| RPC cache misses recent signatures | Medium | Use signature status/history search, alternate RPC, defer final fulfillment |
| Support cannot prove paid state | Medium | Build evidence packet from order, reference, signature, token delta |
| UI callback says paid but backend disagrees | Medium | Treat backend as source of truth, review wallet callback handling |

## Evidence Packet

For every incident, produce:

- Incident start and detection time.
- Affected order IDs.
- Expected mint, token program, amount, recipient, and references.
- Observed signatures and commitment levels.
- Webhook delivery IDs and retry status if available.
- Ledger state before and after fix.
- Customer-visible effect.
- Manual actions taken.

## Resolution Rules

- Do not mutate ledger rows in place without preserving the original observation.
- Prefer compensating entries over silent edits.
- Backfill idempotently.
- Require human approval for refunds, treasury transfers, or customer-impacting irreversible fulfillment.
- Update runbooks after closure.

## Postmortem

Write:

- What failed.
- Why existing checks missed it.
- Why impact stopped where it did.
- What automated check or human gate will prevent recurrence.
- What remains intentionally manual.

