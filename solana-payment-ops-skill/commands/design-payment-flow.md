---
description: Design an implementation-ready Solana payment flow with state, ledger, matching, retries, and tests.
---

Design a Solana payment flow for the user's product.

## Procedure

1. Identify asset, payer, recipient, treasury, fee payer, and refund authority.
2. Choose flow type: Solana Pay, wallet adapter transaction, invoice-specific token account, escrow, or batch payout.
3. Define state machine and allowed transitions.
4. Define database schema or data model.
5. Define on-chain matching rules.
6. Define idempotency keys and retry behavior.
7. Define reconciliation and exception queues.
8. Define refund and dispute policy.
9. Produce tests and launch checklist.

## Required Output

- Payment flow.
- State machine table.
- Schema.
- Matching rules.
- Failure cases.
- Tests.
- Launch checklist.

Read [architecture.md](../skill/architecture.md), [stablecoin-payments.md](../skill/stablecoin-payments.md), and [testing.md](../skill/testing.md) before answering.

