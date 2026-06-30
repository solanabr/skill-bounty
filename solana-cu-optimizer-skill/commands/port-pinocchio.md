---
description: "Scaffold and guide an Anchor→Pinocchio port of a proven-hot Solana instruction, re-implementing every safety check and re-benchmarking each step."
---

You are porting a single, proven-hot instruction from Anchor to Pinocchio for maximum CU
reduction. This is pattern #8 — the last resort — and a security-sensitive change.

## Step 1: Pass the decision gate (do not skip)
Confirm ALL of the following (see skill/pinocchio-port.md):
```bash
test -f tools/bencher/baseline.md && echo "baseline exists" || echo "STOP: no baseline"
```
- A committed baseline shows this instruction is hot.
- Anchor-level wins (skill/anchor-tuning.md) are exhausted.
- The CU win materially changes outcomes (ceiling headroom or batching).
If any is false, STOP — optimize within Anchor instead.

## Step 2: Snapshot the safety checklist
List every check the Anchor version enforced: owner, signer, discriminator, PDA seeds/bump,
rent/init, checked arithmetic. None may be dropped in the port.

## Step 3: Scaffold the Pinocchio instruction alongside Anchor
Keep the Anchor version until parity is proven. Target `pinocchio` 0.11.2. For idioms,
delegate to solana-dev → programs-pinocchio.md.

## Step 4: Re-implement checks by hand
Explicitly verify: `account.owner() == program_id`, `is_signer`, discriminator/layout,
`create_program_address` with the stored bump, and `checked_*` arithmetic (see rules/rust.md).

## Step 5: Bench after every step
```bash
make bench
node tools/cu-diff/cu-diff.mjs --baseline tools/bencher/baseline.md --current tools/bencher/out/compute_units.md
```
Two-Strike Rule: if two steps regress correctness or fail to improve CU, STOP and reassess.

## Step 6: Parity test, then gate + review
Run identical fixtures against both versions; assert identical state transitions. Only then
retire the Anchor version. Add the new instruction to the gate (`make baseline`) and route
the change through solana-dev → security.md.

---
**Remember**: Pinocchio gives you nothing for free. The common failure is a missing check. CU is never worth lost safety.
