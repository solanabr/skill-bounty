# Monitoring and Runbooks

Use this file for operational readiness, alerts, dashboards, and incidents.

## Core Metrics

| Metric | Why it matters |
| --- | --- |
| Open invoices by age | Detect stuck checkout and watcher failures |
| Observed payments not confirmed | Detect parsing or confirmation issues |
| Settled invoices without fulfillment | Detect business-side failures |
| Webhook lag and retry count | Detect provider or queue degradation |
| Reconciliation exception count | Detect ledger drift |
| Treasury balance drift | Detect accounting or transfer errors |
| Refund failure rate | Detect authority, balance, or RPC problems |
| RPC error rate and latency | Detect infrastructure degradation |

## Alerts

Start with these alerts:

- Any settled payment without fulfillment after expected SLA.
- Any token balance drift above a small fixed threshold.
- Payment watcher no progress for more than 5 minutes during business hours.
- Webhook retry queue older than 10 minutes.
- Refund submitted but not confirmed after expected confirmation window.
- Exception queue growth above normal baseline.
- Treasury token balance below payout or refund reserve.

## Incident Severity

| Severity | Example | Immediate action |
| --- | --- | --- |
| SEV-1 | Funds at risk, duplicate settlement, treasury drift | Pause checkout, refunds, and payouts |
| SEV-2 | Payments accepted but fulfillment delayed | Disable fulfillment automation, keep support informed |
| SEV-3 | Webhook provider delayed but polling works | Backfill and monitor |
| SEV-4 | Dashboard or reporting issue | Fix without pausing checkout |

## SEV-1 Runbook

1. Pause new checkout if duplicate settlement or treasury drift is suspected.
2. Disable automated refunds and payouts.
3. Snapshot:
   - Recent signatures.
   - Treasury token account balances.
   - Current ledger entries.
   - Queue depth and failed jobs.
4. Reconcile from the last known clean slot.
5. Classify all exceptions.
6. Apply approved adjustments or reversals.
7. Resume one automation path at a time.
8. Write a post-incident note with root cause and controls added.

## RPC Degradation Runbook

1. Switch reads to backup RPC provider if configured.
2. Stop marking payments failed only because one provider timed out.
3. Increase polling interval if rate-limited.
4. Backfill from last safe slot after service recovers.
5. Compare provider results before clearing incident.

## Dashboard Layout

Create a payment operations dashboard with:

- Today: invoices created, paid, settled, refunded.
- Aging: open, observed, confirmed but not settled.
- Exceptions: count by type and oldest unresolved.
- Treasury: balance, expected ledger balance, drift.
- Infrastructure: watcher slot, RPC health, queue depth.
- Recent incidents and active pauses.

