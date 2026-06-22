# Refunds and Disputes

Use this file when handling reversals, duplicate payments, wrong-token payments, underpayments, overpayments, customer disputes, and refund controls.

## Refund State Machine

| State | Meaning | Next states |
| --- | --- | --- |
| `refund_requested` | Customer, operator, or policy requested refund | `refund_approved`, `refund_rejected`, `manual_review` |
| `refund_approved` | Refund may be executed | `refund_submitted`, `manual_review` |
| `refund_submitted` | Refund transaction submitted | `refund_confirmed`, `refund_failed` |
| `refund_confirmed` | Refund confirmed on-chain and ledger posted | `closed` |
| `refund_failed` | Transaction failed or expired | `refund_approved`, `manual_review` |
| `manual_review` | Human decision needed | Any approved next state |
| `closed` | Terminal | none |

## Required Refund Record

```json
{
  "refundId": "rf_01J...",
  "invoiceId": "inv_01J...",
  "reason": "duplicate_payment",
  "assetMint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "amountBaseUnits": "25000000",
  "destinationAddress": "customer token account",
  "approvedBy": "operator or policy id",
  "sourcePaymentSignature": "original payment signature"
}
```

## Safe Defaults

| Scenario | Default policy |
| --- | --- |
| Duplicate payment | Settle once and refund duplicate |
| Overpayment | Settle invoice and refund excess |
| Underpayment | Request top-up or refund underpaid amount |
| Wrong token | Manual review; refund if recoverable and policy permits |
| Wrong destination | Do not promise recovery; open support case |
| Fraud or abuse concern | Freeze automated refund, escalate review |

## Controls

- Require a durable approval before refund execution.
- Use limits per refund, per operator, and per day.
- Separate read-only support roles from refund execution roles.
- Record the original payment signature and refund signature.
- Reconcile refunds against treasury balance.
- Keep refund reasons enumerable for reporting.

## Dispute Workflow

1. Capture customer claim, invoice id, payer wallet, and signature.
2. Verify chain evidence and app ledger status.
3. Check fulfillment logs.
4. Choose one outcome:
   - Payment valid and fulfilled.
   - Payment valid but fulfillment failed.
   - Payment invalid or wrong destination.
   - Duplicate, overpaid, or underpaid.
5. Post an operator decision event.
6. Execute refund or fulfillment correction if approved.
7. Close dispute only after reconciliation confirms the ledger.

## What Not To Do

- Do not execute refunds from an unlogged support chat decision.
- Do not refund more than the settled amount without an explicit adjustment.
- Do not send refunds to a new address without policy approval.
- Do not delete exception evidence after a refund.

