# What CU Measurement Can and Cannot Tell You

> Read when: you are about to make a decision based on a CU number. Being honest about these
> boundaries is part of the skill — overstating precision is how good measurements lead to
> bad calls.

## What Mollusk CU *does* tell you

- A **deterministic, repeatable** CU cost for an instruction given fixed program bytecode and
  inputs. Excellent for *relative* comparisons (before/after) and for regression gating.
- A number that **matches on-chain** consumption for the same program and the same accounts.

## What it does *not* guarantee

1. **Real mainnet CU can differ.** Actual consumption shifts with:
   - **Account sizes** — larger accounts cost more to (de)serialize; bench the realistic size.
   - **CPI-target versions** — if you CPI into another program, *its* CU is part of your tx,
     and it can change when that program upgrades.
   - **Syscall cost changes across Agave releases** — absolute CU can move with the runtime.
   → Confirm hot numbers on a **Surfpool mainnet fork** with cloned real accounts
     (delegate to [testing.md](../solana-dev/testing.md)), and read the on-chain
     `consumed N of M` log ([measure.md](measure.md)).

2. **CU is not the whole cost.** Lowering CU only lowers *fees* if you also lower the
   requested `SetComputeUnitLimit` ([budget-model.md](budget-model.md)). And fees are a small
   part of UX — landing/delivery is a separate concern this skill does not cover.

3. **CU says nothing about correctness or security.** A faster instruction that drops a check
   is a regression, not an optimization. Every optimization — especially a Pinocchio port —
   must preserve all owner/signer/PDA/discriminator/arithmetic checks. Route risky changes to
   [security.md](../solana-dev/security.md).

4. **The block limit is governed and changes.** 60,000,000 CU today; SIMD-0286 (→100M) is
   **proposed, not live**. Do not hard-code assumptions about headroom — verify against the
   live cluster (see [resources.md](resources.md)).

5. **Micro-optimizations can be noise.** Sub-100 CU deltas may be within run-to-run or
   toolchain variance. The gate's `--max-abs 500` default exists for this reason. Do not
   refactor for a delta you cannot reliably reproduce.

## Honesty rules for this skill

- Never present an estimated CU number as a measured one. If you did not bench it, say so.
- Always cite where a number came from (your bench run, or a source in
  [resources.md](resources.md)).
- When you cannot measure (e.g. no toolchain available in the session), say what you would
  measure and how, rather than inventing a figure.
- State the toolchain (Agave/Rust/Mollusk versions) alongside any absolute number — it is
  meaningless without it.

---

**See also:** [resources.md](resources.md) for the pinned sources behind every figure.
