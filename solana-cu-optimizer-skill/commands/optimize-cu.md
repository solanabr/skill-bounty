---
description: "Apply measured compute-unit optimizations to a Solana program, ranked by impact, and re-benchmark to prove each win."
---

You are reducing the compute-unit cost of a Solana program. Measure, change one thing,
re-measure, keep only what helped. Follow these steps.

## Step 1: Baseline + attribution
```bash
make bench && cat tools/bencher/out/compute_units.md
```
Attribute the dominant cost using skill/interpreting.md. Do not proceed until you know what
is expensive and why.

## Step 2: Pick the cheapest high-impact pattern
Consult skill/patterns.md (ranked by ΔCU ÷ effort). Common first wins:
- Re-deriving a PDA? → cache the bump (`find_program_address` → `create_program_address`,
  ≈12,136 → ≈1,651 CU). See skill/anchor-tuning.md for the Anchor form.
- Large account? → zero-copy (`#[account(zero_copy)]` + `AccountLoader`).
- Hot-path `msg!`? → feature-gate the logs.
- Allocations in loops? → stack buffers.

## Step 3: Apply ONE change, then re-bench
```bash
# make your single edit, then:
make bench
node tools/cu-diff/cu-diff.mjs \
  --baseline tools/bencher/baseline.md \
  --current  tools/bencher/out/compute_units.md
```
Report ΔCU and Δ% for the changed instruction.

## Step 4: Keep or revert
- Improvement matches expectation → keep it.
- No/insufficient movement → **revert** and re-attribute. Two-Strike Rule: after two misses,
  STOP and re-examine your cost model rather than guessing again.

## Step 5: Capture the fee benefit
If you reduced an instruction's CU, lower its requested `SetComputeUnitLimit` to the new
measured value × ~1.1 (skill/budget-model.md). The fee win is only realized if the limit drops.

## Step 6: Lock it in
```bash
make baseline                      # refresh baseline to the improved numbers
git add tools/bencher/baseline.md  # commit so the gate protects the win
```

---
**Remember**: One change at a time. Prove it with numbers. Never trade a safety check for CU.
