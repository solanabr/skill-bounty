---
description: Reconcile Solana stablecoin payment orders against signatures, references, and ledger rows.
---

Run a payment reconciliation pass.

## Steps

1. Read `skill/SKILL.md`.
2. Read `skill/stablecoin-reconciliation.md`.
3. If the user reports an outage or customer impact, read `skill/incident-response.md`.
4. Build a matching table with:
   - Order ID.
   - Expected mint and token program.
   - Expected recipient.
   - Expected amount in minor units.
   - Reference key.
   - Signature.
   - Commitment.
   - Match verdict.
5. Identify duplicates, missing signatures, wrong mints, wrong recipients, wrong token programs, and ambiguous rows.
6. Return a manual review queue and the lowest-risk correction path.

Do not mutate production ledgers unless the user explicitly asks and the change is reversible or separately backed up.

