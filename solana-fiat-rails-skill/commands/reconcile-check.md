---
name: reconcile-check
description: Audit a payout batch for unmatched on-chain transactions, missing webhooks, and state drift. Run against a date range or specific batch ID.
usage: /reconcile-check [--date YYYY-MM-DD] [--batch-id <id>] [--currency NGN|BRL]
---

# Reconcile Check

Audit your payout pipeline for reconciliation gaps. Checks three things:

1. **Unmatched on-chain txs** — Solana transactions that hit your webhook but have no corresponding payout record
2. **Stuck payouts** — records in PAYOUT_INITIATED or PAYOUT_ACCEPTED state older than 30 minutes
3. **State drift** — payouts your DB shows as PAYOUT_SETTLED that the provider API doesn't confirm

## What to Provide

To run this audit, I need:

- **Your payout schema** (table name, column names for: id, state, providerReference, solanaTxSignature, fiatCurrency, stateUpdatedAt)
- **Provider** (Monnify, Paystack, Flutterwave, PIX/Gerencianet)
- **Date range** or batch ID to scope the audit
- **Access to your DB** (share query results, not credentials)

## Output

I will produce:

```
RECONCILE REPORT — [date/batch]
================================
Checked:        [N] payouts
Stuck:          [N] payouts in PAYOUT_INITIATED / PAYOUT_ACCEPTED > 30min
  → [list of IDs and how long they've been stuck]
Drift detected: [N] payouts showing PAYOUT_SETTLED in DB but not at provider
  → [list of IDs]
Unmatched txs:  [N] Solana txs with no payout record
  → [list of signatures]

RECOMMENDED ACTIONS:
1. [specific action for stuck payouts]
2. [specific action for drifted records]
3. [specific action for unmatched txs]
```

## Read These First

- [reconciliation-patterns.md](../skill/reconciliation-patterns.md) — full reconciliation job implementation
- [nigeria-rails.md](../skill/nigeria-rails.md) — Monnify/Paystack status check endpoints
- [brazil-pix.md](../skill/brazil-pix.md) — PIX status polling
