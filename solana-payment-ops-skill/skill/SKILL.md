---
name: solana-payment-ops
description: Solana payment operations skill for designing, implementing, and reviewing stablecoin checkout, Solana Pay flows, invoice state machines, payment confirmation, reconciliation, refunds, disputes, webhooks, monitoring, and launch readiness for money-moving Solana apps.
user-invocable: true
---

# Solana Payment Ops Skill

Use this skill when the task involves Solana payments after the basic transfer demo: invoices, checkout, SPL token settlement, payment references, webhook retries, reconciliation, refunds, disputes, monitoring, or launch readiness.

## Default Position

Build payment systems as auditable workflows, not one-off transfers.

Before writing code or approving a design, identify:

- The payment asset: SOL, USDC, another SPL token, or a token set.
- The payer, merchant, treasury, fee payer, and refund authority.
- The exact payment state machine.
- The idempotency key and on-chain matching reference.
- The ledger source of truth.
- The confirmation and reconciliation strategy.
- The refund and dispute process.
- Monitoring, alerting, and manual override points.

## Task Routing

| User asks about | Read |
| --- | --- |
| End-to-end payment system design | [architecture.md](architecture.md) |
| Checkout, Solana Pay, references, SPL token transfers | [stablecoin-payments.md](stablecoin-payments.md) |
| Payment matching, ledger, accounting exports, SQL | [reconciliation.md](reconciliation.md) |
| Refunds, underpayments, overpayments, disputes | [refunds-disputes.md](refunds-disputes.md) |
| Alerts, dashboards, incidents, operational runbooks | [monitoring-runbooks.md](monitoring-runbooks.md) |
| Key custody, treasury, token account, PII guardrails | [security-compliance.md](security-compliance.md) |
| Test plans and launch checks | [testing.md](testing.md) |
| External docs and reference links | [resources.md](resources.md) |

## Operating Procedure

1. Classify the payment flow.
   - One-time checkout
   - Subscription or recurring invoice
   - Marketplace escrow or split payout
   - Creator payout or rebate
   - Refund, reversal, or dispute
   - Internal treasury transfer

2. Define durable state before implementation.
   - Draft the invoice, payment, settlement, refund, and dispute states.
   - Define allowed transitions and who can trigger them.
   - Store state changes in an append-only event log when possible.

3. Choose matching strategy.
   - Prefer unique payment references or invoice-specific token accounts.
   - Avoid matching only by amount and timestamp.
   - Require token mint, destination, reference, amount, and slot/signature evidence.

4. Make retries safe.
   - Use idempotency keys for payment creation, webhook consumption, settlement jobs, and refund creation.
   - Treat duplicate webhooks and duplicate poll results as expected behavior.

5. Build reconciliation early.
   - Maintain an application ledger.
   - Compare app ledger, on-chain transactions, token account balances, and processor/webhook events.
   - Write exception queues for late, partial, duplicate, wrong-token, and wrong-destination payments.

6. Add launch controls.
   - Use read-only mainnet probes before write-path launch.
   - Start with conservative per-payment and daily limits.
   - Require alerting before accepting production funds.

## Output Contracts

When designing a payment flow, return:

- Payment sequence diagram or numbered flow.
- State machine table.
- Data model or schema.
- Idempotency and reconciliation rules.
- Failure cases and operator actions.
- Test plan.
- Launch checklist.

When reviewing existing code, return:

- Blocking payment-risk findings first.
- State, matching, idempotency, reconciliation, and custody gaps.
- Concrete code or schema changes.
- Tests to add before launch.

## Guardrails

- Do not advise users to store private keys, seed phrases, wallet secrets, webhook secrets, or treasury authority keys in code.
- Do not treat frontend success callbacks as settlement.
- Do not mark compliance, tax, sanctions, custody, or legal review complete; identify the handoff instead.
- Do not recommend matching payments by amount alone.
- Do not silently ignore overpayments, underpayments, wrong-token payments, or late payments.

## Commands

| Command | Use |
| --- | --- |
| [/design-payment-flow](../commands/design-payment-flow.md) | Produce a complete implementation-ready payment architecture |
| [/reconcile-payments](../commands/reconcile-payments.md) | Analyze ledger/on-chain mismatches |
| [/launch-check](../commands/launch-check.md) | Run a launch-readiness checklist |

## Agents

| Agent | Use |
| --- | --- |
| [payment-ops-architect](../agents/payment-ops-architect.md) | Architecture and state machine decisions |
| [reconciliation-analyst](../agents/reconciliation-analyst.md) | Ledger matching, exception queues, reporting |
| [incident-commander](../agents/incident-commander.md) | Payment incidents, degraded RPC, stuck settlement |

