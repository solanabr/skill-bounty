---
description: "Audit a repository's Solana transaction-sending code against the reliability checklist"
---

You are auditing transaction-sending code for reliability and cost. Use the build checklist in [checklist.md](../skill/checklist.md) (Part 1) and hand off to **tx-optimizer** for the rewrite.

## Procedure
1. **Locate** the send path(s): search for `sendTransaction`, `sendAndConfirm`, `ComputeBudgetProgram`, `setComputeUnitLimit`, `setComputeUnitPrice`, `getLatestBlockhash`, `getRecentPrioritizationFees`, `sendBundle`, `confirmTransaction`.
2. **Score each path** against the checklist sections: Construction, Compute & fees, Lifetime & sending, Resilience.
3. **Report findings** as a table: file:line · issue · severity · fix (with the skill file).
4. Common high-severity flags:
   - Hardcoded CU limit (200k/1.4M) instead of simulation-based. ([compute-budget.md](../skill/compute-budget.md))
   - No priority fee, or a global average for hot accounts, or no ceiling. ([priority-fees.md](../skill/priority-fees.md))
   - Rebuilding (new blockhash) on every retry instead of re-sending the same signed tx. ([sending-and-confirming.md](../skill/sending-and-confirming.md))
   - `skipPreflight: true` without prior simulation.
   - Confirming at `processed`, or no `lastValidBlockHeight` bound.
   - Looping retries on deterministic program errors.
5. **Propose** the minimal diff to bring each path to checklist-passing.

## Output
A prioritized findings table, then the recommended fixes. Don't rewrite silently — show what changed and why.
