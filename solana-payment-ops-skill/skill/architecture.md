# Payment Architecture

Use this file when designing or reviewing an end-to-end Solana payment system.

## Core Components

| Component | Responsibility |
| --- | --- |
| Checkout API | Creates invoice, quote, payment reference, expiry, and idempotency key |
| Wallet UI | Presents Solana Pay URL, transfer instruction, or wallet adapter transaction |
| Chain watcher | Finds candidate transactions by reference, token mint, destination, and amount |
| Confirmation worker | Promotes observed payments from pending to confirmed/settled |
| App ledger | Source of truth for payment, settlement, refund, and adjustment entries |
| Reconciliation job | Compares ledger entries with chain activity and balances |
| Operator console | Handles exceptions, manual reviews, refunds, and disputes |
| Alerting | Detects stuck states, webhook backlog, RPC failures, and balance drift |

## Recommended State Machine

| State | Meaning | Allowed next states |
| --- | --- | --- |
| `draft` | Invoice created but not payable | `open`, `cancelled` |
| `open` | Customer can pay | `observed`, `expired`, `cancelled` |
| `observed` | Candidate transaction found | `confirmed`, `rejected`, `manual_review` |
| `confirmed` | Payment matched with enough confirmation | `settled`, `manual_review` |
| `settled` | Business entitlement or fulfillment granted | `refund_requested`, `disputed` |
| `expired` | Payment window closed with no valid payment | `manual_review` |
| `rejected` | Wrong mint, destination, amount, or reference | `manual_review` |
| `manual_review` | Operator decision needed | `confirmed`, `settled`, `refunded`, `cancelled` |
| `refund_requested` | Refund approved but not executed | `refunded`, `manual_review` |
| `refunded` | Refund transaction recorded | `closed` |
| `disputed` | Customer or merchant dispute open | `settled`, `refund_requested`, `closed` |
| `closed` | Terminal state | none |

## Data Model

Minimum tables or collections:

```sql
create table invoices (
  id text primary key,
  customer_id text not null,
  status text not null,
  token_mint text not null,
  amount_base_units numeric(78, 0) not null,
  destination_address text not null,
  payment_reference text not null unique,
  quote_currency text,
  quote_amount numeric(20, 6),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table payment_events (
  id text primary key,
  invoice_id text not null references invoices(id),
  event_type text not null,
  signature text,
  slot bigint,
  token_mint text,
  amount_base_units numeric(78, 0),
  source_address text,
  destination_address text,
  raw_event jsonb not null,
  created_at timestamptz not null default now()
);

create table ledger_entries (
  id text primary key,
  invoice_id text references invoices(id),
  entry_type text not null,
  asset_mint text not null,
  amount_base_units numeric(78, 0) not null,
  debit_account text not null,
  credit_account text not null,
  source_event_id text references payment_events(id),
  created_at timestamptz not null default now()
);
```

## Matching Rules

Accept a payment only when all required fields match:

- Correct token mint.
- Correct destination address or invoice-specific token account.
- Correct reference or invoice-owned address.
- Amount is exact or within an explicitly documented tolerance.
- Transaction slot is within the invoice payment window or has a defined late-payment policy.
- Signature has not already been consumed by another invoice.

Do not match by amount alone. Amount-only matching creates false positives when many customers pay the same price.

## Idempotency

Use separate idempotency keys for:

- `invoice.create`
- `payment.observe`
- `payment.confirm`
- `ledger.post`
- `fulfillment.grant`
- `refund.create`
- `refund.execute`

Persist the idempotency key with the result. Replays should return the previous result, not run the side effect again.

## Architecture Review Checklist

- The payment reference is unique and indexed.
- The same transaction cannot settle two invoices.
- All external callbacks are retry-safe.
- Fulfillment is gated on settlement, not wallet popup success.
- Reconciliation can run without webhooks.
- Operators have an exception queue.
- Refund authority is separated from read-only monitoring.
- Treasury movement has explicit limits and approvals.

