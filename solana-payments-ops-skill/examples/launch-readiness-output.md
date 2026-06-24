# Example: Launch Readiness Output

Verdict: Ready with fixes.

Evidence checked:

- Checkout uses a Solana Pay URL with a unique reference per order.
- Expected asset is USDC on Solana mainnet, mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, Token Program.
- Backend verifies signature, reference, recipient token account, mint, amount, and transaction error state before crediting the order.
- Webhook handler stores raw observations.

Blockers before launch:

| Severity | Finding | Fix |
|---|---|---|
| High | The webhook worker credits fulfillment before checking duplicate signatures. | Add idempotency key `cluster:signature:instruction_index:mint:recipient_token_account`. |
| Medium | Support dashboard shows "paid" without commitment level. | Show confirmed/finalized status and observation source. |
| Medium | Refund process is only a Slack request. | Add approval record with amount, recipient, original signature, and signer. |

Human gates:

- Human review before first mainnet payment.
- Human review before changing accepted mint or receiving wallet.
- Human approval for refunds and treasury sweeps.

Next checks:

- Backfill tests for duplicate webhook delivery.
- Reconcile five test orders from payment request through final ledger row.
- Confirm monitoring alerts for pending orders older than 15 minutes.

