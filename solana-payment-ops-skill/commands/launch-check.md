---
description: Run a production readiness check for a Solana payment or stablecoin checkout system.
---

Run a launch-readiness review for a Solana payment system.

## Procedure

1. Confirm state machine is implemented.
2. Confirm app ledger and event log exist.
3. Confirm exact token mint, destination, amount, and reference matching.
4. Confirm duplicate webhook replay test passes.
5. Confirm reconciliation has run cleanly.
6. Confirm refund and dispute workflows are tested.
7. Confirm treasury and RPC monitoring are live.
8. Confirm limits, pause controls, and operator roles.
9. Confirm compliance handoffs are identified.

## Required Output

- Launch status: ready, ready with conditions, or not ready.
- Blocking issues.
- Required fixes.
- Tests to run.
- First-week monitoring checklist.

Read [monitoring-runbooks.md](../skill/monitoring-runbooks.md), [security-compliance.md](../skill/security-compliance.md), and [testing.md](../skill/testing.md) before answering.

