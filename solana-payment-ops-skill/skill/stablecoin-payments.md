# Stablecoin Payments

Use this file for Solana Pay, SPL token, USDC, invoice, and checkout flows.

## Payment Flow Types

| Flow | Best for | Matching strategy |
| --- | --- | --- |
| Solana Pay transfer URL | Wallet-friendly checkout | Reference key, recipient, token mint, amount |
| Wallet adapter transaction | App-controlled checkout UI | App-created instruction and persisted invoice |
| Invoice-specific token account | High-volume same-price checkout | Destination account plus token mint |
| Escrow program | Marketplaces, milestones, disputes | Program state plus settlement event |
| Batch payout | Creator, affiliate, or worker payouts | Payout batch id and signature map |

## Solana Pay Checkout

For a checkout invoice:

1. Create an invoice row with amount, token mint, recipient, reference, and expiry.
2. Render a Solana Pay URL or wallet adapter transaction with the same fields.
3. Poll or subscribe for transactions containing the reference.
4. Validate mint, amount, destination, reference, and timing.
5. Post ledger entries.
6. Grant fulfillment only after the ledger entry is durable.

Required invoice fields:

```json
{
  "invoiceId": "inv_01J...",
  "tokenMint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "amountBaseUnits": "25000000",
  "destinationAddress": "merchant token account",
  "paymentReference": "unique public key or reference",
  "expiresAt": "2026-06-19T18:00:00Z"
}
```

## Amount Handling

Use integer base units for all ledger math.

- SOL: lamports.
- USDC: integer token base units using the mint decimals.
- Fiat display: derived field only.
- Quotes: store quoted fiat currency, quote timestamp, provider, and expiry.

Do not store payment state as floating point numbers.

## Confirmation Policy

Use a policy based on product risk:

| Product risk | Suggested handling |
| --- | --- |
| Low-value digital entitlement | Confirmed transaction plus later reconciliation |
| High-value goods | Higher confirmation threshold and manual exception review |
| Payouts | Two-person approval or programmatic limits |
| Refunds | Durable approval record before transaction execution |

## Late Payments

Late payments must not disappear. Route them to an exception queue:

- If invoice expired but no replacement invoice exists, operator can settle manually.
- If invoice expired and customer already received another invoice, prevent double fulfillment.
- If token or destination is wrong, record the event and provide support instructions.

## Partial and Overpayments

Define policy before launch:

| Case | Safe default |
| --- | --- |
| Underpayment | Hold in manual review, request top-up or refund |
| Overpayment | Settle invoice, queue excess refund |
| Wrong token | Manual review; do not fulfill automatically |
| Wrong destination | Support case; do not credit without proof and operator approval |
| Duplicate payment | Settle once, queue duplicate refund |

## Webhook and Polling Reliability

Webhook providers can miss, duplicate, or delay events. Always support a backfill path:

- Store the last scanned slot per watcher.
- Scan from the last known safe slot after outages.
- Deduplicate by signature and instruction index.
- Re-validate events before posting ledger entries.

## Merchant Checkout Checklist

- Unique reference or destination per invoice.
- Exact mint and amount validation.
- Expiry visible to customer.
- Payment status page does not depend on one browser tab.
- Customer support can search by invoice id, wallet address, signature, and reference.
- Refund path is documented.

