# Reconciliation

Use this file when comparing app payments with on-chain activity, webhook events, token balances, or accounting exports.

## Reconciliation Sources

| Source | What it proves | Weakness |
| --- | --- | --- |
| App ledger | Business accounting intent | Can drift if workers fail |
| On-chain transaction | Actual token movement | Needs parsing and matching |
| Token account balance | Aggregate asset position | Does not explain individual invoices |
| Webhook event | Fast notification | Can duplicate, lag, or miss |
| Accounting export | Finance reporting view | Often delayed or transformed |

## Matching Keys

Use a tiered match:

1. Strong match: signature, instruction index, token mint, destination, and reference.
2. Acceptable match: invoice-specific destination, token mint, amount, and slot window.
3. Manual-only match: amount, payer, and timestamp without reference.

Never auto-settle with amount-only matching.

## Ledger Invariants

Check these after every reconciliation run:

- Every settled invoice has exactly one settlement ledger entry.
- Every settlement ledger entry points to one source event.
- Every source event is consumed by at most one invoice.
- Token mint and amount match between invoice, event, and ledger.
- Refund entries never exceed settled payment entries unless there is an explicit adjustment.
- Treasury balance delta equals net ledger movement after fees and known adjustments.

## Exception Queue

Create explicit exception categories:

| Category | Trigger | Operator action |
| --- | --- | --- |
| `missing_chain_event` | Invoice settled in app but no matching chain event | Freeze fulfillment or investigate worker bug |
| `unmatched_chain_event` | Valid transfer with no invoice match | Search stale invoices or create support case |
| `amount_mismatch` | Payment amount differs from invoice | Top-up, partial refund, or manual settlement |
| `duplicate_signature` | Same signature linked to more than one invoice | Keep one, reverse others |
| `late_payment` | Payment after invoice expiry | Manual settlement or refund |
| `balance_drift` | Token account balance differs from ledger | Halt payouts, inspect all recent entries |

## Example Queries

Unsettled invoices with observed payments:

```sql
select i.id, i.status, e.signature, e.amount_base_units, e.created_at
from invoices i
join payment_events e on e.invoice_id = i.id
where i.status in ('open', 'observed')
  and e.event_type = 'payment_observed'
order by e.created_at asc;
```

Potential duplicate signatures:

```sql
select signature, count(*) as event_count
from payment_events
where signature is not null
group by signature
having count(*) > 1;
```

Ledger settlement without source event:

```sql
select *
from ledger_entries
where entry_type = 'settlement'
  and source_event_id is null;
```

Balance drift check:

```sql
select asset_mint,
       sum(case when credit_account = 'treasury' then amount_base_units else 0 end) -
       sum(case when debit_account = 'treasury' then amount_base_units else 0 end) as expected_treasury_delta
from ledger_entries
group by asset_mint;
```

## Reconciliation Runbook

1. Freeze automated refunds and payouts if treasury drift exceeds threshold.
2. Snapshot token account balances and recent signatures.
3. Pull all payment events since the last clean slot.
4. Re-run deterministic matching.
5. Emit exception queue rows, not ad hoc notes.
6. Resolve exceptions with audit records.
7. Resume automation only after drift returns to zero or an approved adjustment explains it.

