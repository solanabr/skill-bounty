---
description: "Decide push vs Merkle-claim, size batches, estimate cost, and produce a reviewable distribution run plan"
---

You are producing a **distribution run plan** from a snapshot. Reference [distributions.md](../skill/distributions.md) and [merkle-distributor.md](../skill/merkle-distributor.md).

## Inputs to confirm
- **Snapshot** file (with its `sha256` hash and pinned slot).
- **Pool**: total payout amount + payout token (USDC default) and its decimals.
- **Asset type being moved**: stablecoin (legacy SPL) vs a hooked Token-2022 asset (changes the transfer instruction + allowlist requirement).
- **Recipient count** and whether claims should be **optional** / publicly claimable.
- **Treasury / authority**: Squads multisig expected for value movement.

## Procedure
1. **Choose the engine** using the decision table:
   - Vetted, known holder set + issuer-controlled timing + ≤ ~5k → **pro-rata push**.
   - Large/unknown set, optional/public claims, or holder-pays-gas → **Merkle claim**.
   State the reason.
2. **Compute allocations** with integer base-unit pro-rata math; assert `Σ == pool`; assign the rounding remainder deterministically.
3. **Size batches** (push): ~6 payouts/tx, fewer if creating ATAs or the asset is hooked; add a priority fee.
4. **Estimate cost**: `recipients × (base fee + priority fee) + ATA rent for new recipients` (+ tree/treasury setup for claim). Surface the total.
5. **Identify exceptions**: recipients that can't receive (frozen/non-allowlisted/contract) — list them with a disposition (resolve KYC, route to claim, or exclude).
6. **Emit the run plan**: engine + rationale, allocation table summary, batch count, cost estimate, treasury funding requirement, exceptions, and the **dry-run command** (simulate + Surfpool fork) to run before mainnet.

## Guardrails
- Plan only — do not move funds. Execution happens after the user approves the plan and a successful dry-run.
- Require the snapshot hash in the plan so the run is tied to a specific holder set.
- For a hooked asset, the plan must confirm every recipient is allowlisted/thawed (or routed to claim).
