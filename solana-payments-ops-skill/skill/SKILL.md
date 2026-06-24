---
name: solana-payments-ops
description: Solana stablecoin and payment operations for founders and engineers. Use for Solana Pay checkout design, USDC and Token-2022 payment flows, webhook/indexer architecture, payment reconciliation, refund/support workflows, wallet-risk public evidence triage, payment incident response, treasury handoff, and launch readiness. Operational guidance only: not legal advice, not a smart-contract audit, and never asks for private keys or signs/broadcasts mainnet transactions without a human-review gate.
user-invocable: true
---

# Solana Payments Ops

Use this skill for production payment operations after a prototype exists. Keep the answer practical, evidence-backed, and scoped to operational decisions.

## First Principles

- Treat every payment as a state machine: requested, submitted, confirmed, finalized, credited, refunded, disputed, or failed.
- Validate mint address, token program, amount units, recipient, reference key, memo, transaction signature, commitment level, and source of truth.
- Use idempotent processing for webhooks and support tools.
- Prefer read-only evidence gathering before any action.
- Escalate legal, sanctions, issuer-freeze, custodial, or law-enforcement questions to qualified professionals.
- Never ask for private keys, seed phrases, wallet export files, or custodial secrets.
- Do not sign or broadcast mainnet transactions without explicit human review.

## Route By Task

| User asks about | Read |
|---|---|
| Checkout architecture, data flow, state machine, source of truth | [payment-architecture.md](payment-architecture.md) |
| Solana Pay URLs, QR codes, references, transaction requests, Commerce Kit | [solana-pay.md](solana-pay.md) |
| USDC/Token-2022 ledger matching, webhooks, duplicate credits, refunds | [stablecoin-reconciliation.md](stablecoin-reconciliation.md) |
| Counterparty wallet screening using public evidence | [wallet-risk-triage.md](wallet-risk-triage.md) |
| Failed payments, stuck transactions, webhook loss, double credit, user impact | [incident-response.md](incident-response.md) |
| Signer separation, payout handoff, monitoring, treasury controls | [treasury-ops.md](treasury-ops.md) |
| Source URLs and maintenance notes | [references.md](references.md) |

## Output Shape

For reviews, use:

1. Bottom line.
2. Evidence checked.
3. Risks by severity.
4. Required fixes before launch or before resuming operations.
5. Human-review gates.
6. Follow-up commands or checks.

For wallet-risk triage, use:

1. Verdict with confidence label.
2. Exact address, chain, and time checked.
3. Evidence table with source, result, and limitation.
4. Escalation flags.
5. Practical next step.

## Commands

- `/payment-readiness` - structured launch-readiness review.
- `/reconcile-payments` - reconcile orders, signatures, references, and ledger rows.
- `/wallet-risk-review` - public-source wallet evidence review.

