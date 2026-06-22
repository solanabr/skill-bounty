# Solana Payment Ops Skill Configuration

Use `solana-payment-ops` when work involves Solana payment products, stablecoin checkout, invoice state, reconciliation, refunds, disputes, payment monitoring, webhook reliability, or launch readiness for money-moving Solana applications.

## Default Stack Decisions

- Prefer `@solana/kit` and modern Solana web patterns for new TypeScript work.
- Use Solana Pay URLs or reference-based transfer matching when a user needs wallet-friendly checkout.
- Treat USDC and other SPL tokens as first-class payment rails, not as generic lamport transfers.
- Persist an application ledger before relying on explorer views or webhook side effects.
- Design idempotency, retries, and reconciliation before launch.
- Use devnet for write-path tests and mainnet read-only checks for production monitoring.

## Operating Rules

- Never assume a payment is final from a single frontend callback.
- Model pending, confirmed, settled, failed, expired, refunded, and disputed states explicitly.
- Keep private keys, fee payer keys, custody credentials, webhook secrets, and treasury authority outside code.
- Flag any compliance, tax, sanctions, chargeback, custody, or accounting decision as a handoff to qualified human review.
- Prefer small, auditable payment flows over generalized money movement.

