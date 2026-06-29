---
description: "Reconcile an executed distribution against its manifest and live on-chain state"
---

You are **verifying** a completed (or in-progress) distribution. Reference [receipts-audit.md](../skill/receipts-audit.md).

## Inputs to confirm
- **Manifest** file (header: snapshotHash, payoutMint, pool, engine, treasury; rows: owner, owedAmount, sentAmount, status, signature, confirmedSlot).
- **Snapshot** file referenced by the manifest header.
- **RPC** for on-chain verification.

## Procedure
1. **Re-hash the snapshot** and confirm it matches `manifest.snapshotHash`. Mismatch → stop; the manifest references a different holder set.
2. **Close the math**:
   - Push: `Σ owedAmount == pool` and `Σ sentAmount == Σ owedAmount` for confirmed rows.
   - Claim: `claimed + reclaimed == total`.
3. **Verify on-chain** (sample or full): each `confirmed` row's `signature` resolves at/near `confirmedSlot` and the transfer/amount/recipient match. Spot-check memos tie to `campaign + snapshotHash`.
4. **List discrepancies**: rows marked confirmed without a resolving signature (phantom payments), sent≠owed, unresolved failures, or recipients in the snapshot missing from the manifest.
5. **Report**: PASS/FAIL with `owed / sent / pool / paidCount / failedCount`, the discrepancy list, and (claim) the unclaimed/reclaim status.

## Guardrails
- A signature that doesn't resolve on-chain is a **failure**, even if the manifest says confirmed — never accept the manifest's word over chain state.
- Treat any sent≠owed or unaccounted escrow as FAIL until explained.
- Don't print full holder/manifest data into shared output — summarize; the detail stays in the registrar's system of record.
