---
description: Reconcile Solana payment ledger records against on-chain transfers, webhook events, and token account balances.
---

Run a payment reconciliation analysis.

## Procedure

1. Identify source datasets: invoices, payment events, ledger entries, on-chain signatures, token balances, webhooks.
2. Define matching keys.
3. Check duplicate signatures.
4. Check settled invoices without source events.
5. Check observed payments not settled.
6. Check refunds against original settlement.
7. Compare treasury balance delta to ledger delta.
8. Produce exception queue and operator actions.

## Required Output

- Data sources.
- Matching rules.
- Queries or pseudo-queries.
- Exceptions.
- Operator actions.
- Automation fixes.

Read [reconciliation.md](../skill/reconciliation.md) and [refunds-disputes.md](../skill/refunds-disputes.md) before answering.

