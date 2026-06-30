# Interpreting CU Measurements

> Read when: you have numbers and need to know *why* an instruction is expensive and what to
> do about it.

## Reading the bench report

`compute_units.md` columns:

| Column | Meaning |
|--------|---------|
| `Name` | The bench case name you passed to `.bench((name, ...))` |
| `CUs` | Compute units consumed by that instruction in this run |
| `Delta` | Change vs the previous committed run of this report (Mollusk's own diff) |

The `cu-diff` tool adds an explicit baseline comparison (`Δ`, `Δ%`) with a pass/fail verdict
against thresholds — use that for gating, and the raw `CUs` for absolute reasoning.

## Attributing CU to causes

Work top-down. Most CU on Solana goes to a small number of usual suspects:

| Symptom in the code | Likely cost | Confirm by | Fix |
|---|---|---|---|
| `find_program_address` (esp. in a loop) | **~12,136 CU each** | Replace with `create_program_address` and re-bench | [patterns.md](patterns.md) #1 |
| Full Borsh (de)serialize of a large account | scales with size | Bench with zero-copy variant | [anchor-tuning.md](anchor-tuning.md) #2 |
| Many `msg!`/`format!` calls | 100s–1,000s | Feature-gate logs, re-bench | [patterns.md](patterns.md) #3 |
| `Vec`/`String`/allocations in loops | varies | Replace with stack buffers | [patterns.md](patterns.md) #4 |
| Multiple/looped CPIs | ~1,000+/CPI | Batch or hoist out of loop | [patterns.md](patterns.md) #5 |
| Large per-instruction work overall | high fixed cost | `sol_log_compute_units()` checkpoints | consider Pinocchio |

To localize cost *inside* one instruction, bracket suspect blocks with
`sol_log_compute_units()` (see [measure.md](measure.md) §4) and read the deltas between the
`units remaining` lines. The biggest drop is your hotspot.

## Sanity checks before trusting a number

- **Release build?** `cargo build-sbf` is release by default; never attribute from a debug
  build.
- **Representative inputs?** CU depends on account sizes and branch taken. Bench the realistic
  case, not the empty one.
- **Same toolchain?** Compare reports built with the same Agave/Rust versions; a toolchain
  bump can shift absolute CU (see [limits.md](limits.md)).
- **One change at a time.** Attribute by changing a single thing and re-benching. Stacked
  changes hide which one helped (or hurt).

## Turning attribution into a plan

1. Rank suspects by CU (largest first).
2. For the top suspect, pick the matching pattern and estimate ΔCU from
   [patterns.md](patterns.md).
3. Apply, re-bench, record actual ΔCU and Δ%.
4. If actual ≪ predicted twice in a row → Two-Strike Rule: stop and re-attribute (your model
   of the cost is wrong).
5. Once improved, lower `SetComputeUnitLimit` to capture the fee benefit
   ([budget-model.md](budget-model.md)) and add the case to the gate
   ([regression-gate.md](regression-gate.md)).

---

**Next:** apply a fix from [patterns.md](patterns.md); know the caveats in [limits.md](limits.md).
