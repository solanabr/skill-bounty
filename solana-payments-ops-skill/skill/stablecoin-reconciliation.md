# Stablecoin Reconciliation

Use this file for payment ledgers, webhooks, indexers, refunds, duplicate credits, and support proofs.

## Reconciliation Inputs

Collect:

- Internal order ledger.
- Expected mint, token program, amount, recipient, and reference per order.
- Transaction signatures observed by wallet callback, webhook, RPC, or indexer.
- Token balance deltas for payer and receiver accounts.
- Commitment level and timestamp for each observation.
- Refund or chargeback rows, if any.

## Canonical Match

A payment matches an order only when all applicable fields align:

- Correct cluster.
- Correct signature.
- Correct reference key or deterministic order marker.
- Correct recipient token account.
- Correct mint.
- Correct token program.
- Correct amount policy.
- No transaction error.
- Sufficient commitment for the product's fulfillment policy.

## Idempotency

Use a stable idempotency key:

```text
cluster:signature:instruction_index:mint:recipient_token_account
```

Webhook handlers must be safe if:

- The same event arrives multiple times.
- The backend times out after writing the ledger row.
- A worker retries after a partial failure.
- RPC and webhook disagree temporarily.

Return HTTP 200 quickly from webhook endpoints and process heavy business logic asynchronously.

## Ledger Tables

Minimum operational tables:

- `orders`: internal order state and expected payment terms.
- `payment_requests`: presented payment URLs or transaction requests.
- `payment_observations`: raw webhook/RPC/indexer observations.
- `payment_matches`: verified match between order and on-chain transfer.
- `fulfillment_events`: customer-impacting state transitions.
- `refunds`: refund request, approval, signature, and status.
- `support_notes`: manual evidence and decisions.

## Refund Workflow

- Confirm the original credit and fulfillment state.
- Confirm who is authorized to approve the refund.
- Build the refund transaction in a dry-run or unsigned form first.
- Human-review recipient, mint, amount, fee payer, and memo.
- Sign only after approval.
- Reconcile refund signature back to the original order.

## Common Breaks

| Symptom | Likely causes | First checks |
|---|---|---|
| Customer paid but order still pending | Reference mismatch, webhook delayed, RPC commitment mismatch, wrong cluster | Signature status, token balance delta, reference, cluster |
| Order credited twice | Duplicate webhook, non-idempotent retry, manual support override | Idempotency key, fulfillment events, webhook delivery log |
| Payment cannot be found by RPC | Recent cache miss, wrong endpoint, unsupported history search | `getSignatureStatuses`, `searchTransactionHistory`, explorer, alternate RPC |
| Wrong asset received | Symbol-only validation, fake mint, wrong token program | Mint address, token program, issuer metadata |
| Refund sent to wrong account | Payer wallet confused with token account or support-edited recipient | Original transfer accounts, approval record |

## Output Format

Return:

- Reconciliation verdict.
- Matched rows.
- Unmatched rows.
- Duplicate or conflicting observations.
- Manual review queue.
- Required code or ops fixes.

