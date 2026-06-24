# Payment Architecture

Use this file when the user needs architecture, launch readiness, or payment data-flow decisions.

## Intake

Collect only public or non-secret facts:

- Product type and buyer flow.
- Network and cluster.
- Asset mint and token program.
- Merchant wallet or treasury address.
- Whether the flow uses Solana Pay URL, Commerce Kit, direct token transfer, transaction request, or server-built transaction.
- Order ID model, reference-key model, memo model, and support tooling.
- Indexer, webhook, RPC, and ledger storage choices.
- Refund and dispute path.

Do not request private keys, seed phrases, wallet export files, custodial dashboard secrets, or live signing authority.

## Architecture Checklist

### Payment Identity

- Use a unique internal order ID.
- Use a unique Solana Pay `reference` address or deterministic reference mapping per payable order.
- Store the transaction signature separately from the order ID and reference.
- Store payer wallet, receiver wallet, mint, token program, amount in minor units, commitment observed, and source of observation.

### Source Of Truth

Pick one canonical write path:

- Webhook as fast signal, then RPC or indexed read as confirmation.
- Polling/indexer read as canonical signal, webhook as acceleration.
- Custodial processor event as canonical signal, on-chain read as audit evidence.

Do not credit value from UI callback alone.

### State Machine

Use explicit states:

```text
created -> payment_requested -> submitted -> confirmed -> finalized -> credited
created -> payment_requested -> expired
submitted -> failed
credited -> refund_requested -> refund_submitted -> refund_confirmed
credited -> dispute_open -> resolved
```

Every state transition should be idempotent and auditable.

### Commitment Policy

- Use `confirmed` for most user-facing "received" updates when the product can tolerate rare rollback risk.
- Use `finalized` before irreversible fulfillment, large value release, or treasury accounting close.
- Keep send, confirm, webhook, and support tooling consistent about commitment terminology.
- Record when a status came from a recent cache versus history search.

### Token Program Policy

- Validate the mint address, issuer, decimals, and token program before accepting a payment.
- Derive ATAs with the correct token program. Legacy SPL Token and Token-2022 produce different ATA addresses.
- Treat same-symbol assets as different assets unless mint and issuer match.

### Failure Boundaries

Document:

- What happens if the webhook is delayed, duplicated, or lost.
- What happens if RPC returns `null` for a recently observed signature.
- What happens if the customer pays the wrong amount, mint, or recipient.
- What happens if the customer pays twice.
- Who can pause payment acceptance.

## Launch Readiness Result

Return:

- `Ready`, `Ready with fixes`, or `Not ready`.
- Required blockers.
- Operational risks.
- Evidence gaps.
- Human gates before mainnet signing, treasury movement, or customer-impacting changes.

