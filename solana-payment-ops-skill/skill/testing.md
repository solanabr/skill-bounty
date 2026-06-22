# Testing

Use this file to build a test plan for Solana payment systems.

## Test Layers

| Layer | Purpose |
| --- | --- |
| Unit | Amount math, state transitions, idempotency, matching rules |
| Integration | Invoice creation, watcher, ledger posting, fulfillment |
| Devnet write-path | Wallet transaction creation and confirmation behavior |
| Mainnet read-only | RPC parsing, token account monitoring, dashboard queries |
| Chaos | Duplicate webhooks, delayed jobs, RPC failure, queue replay |
| Operator | Manual review, refunds, dispute resolution, pause controls |

## Required Unit Tests

- Invoice cannot settle without a matching token mint.
- Invoice cannot settle with wrong destination.
- Invoice cannot settle twice from the same signature.
- Duplicate webhook replay is idempotent.
- Expired invoice routes late payment to manual review.
- Underpayment does not auto-fulfill.
- Overpayment creates an excess refund task.
- Refund cannot exceed settled amount without adjustment.

## Integration Tests

Minimum integration scenario:

1. Create invoice.
2. Generate payment reference.
3. Simulate observed token transfer event.
4. Confirm payment.
5. Post ledger entry.
6. Trigger fulfillment.
7. Re-run the same event and verify no duplicate fulfillment.
8. Run reconciliation and verify no exception.

## Devnet Tests

Use devnet for write-path smoke tests:

- Wallet adapter or Solana Pay transaction opens correctly.
- Transaction includes expected destination, mint, amount, and reference.
- Confirmation worker observes the transaction.
- App moves through `open -> observed -> confirmed -> settled`.
- Refund test signs and confirms with a non-production key.

## Mainnet Read-Only Tests

Before launch, test read-only parsing against known public transactions:

- SPL token transfers.
- Reference-bearing transactions if available.
- Failed transactions.
- Transactions with multiple token instructions.
- Token account balance reads.

Do not run production writes as a test unless the user explicitly authorizes a controlled payment.

## Launch Checklist

- State machine documented and implemented.
- App ledger exists and is durable.
- Reconciliation job has run cleanly.
- Duplicate webhook test passes.
- Late, partial, and overpayment paths tested.
- Refund controls tested with non-production funds.
- Treasury balance dashboard live.
- Payment watcher has backup RPC or backfill strategy.
- Support team can search by invoice id, wallet, reference, and signature.
- Production limits and pause controls configured.

