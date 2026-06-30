# Measuring Compute Units

> Read when: you need a CU number. **No optimization happens before a baseline exists.**

There are three ways to get a CU number, in decreasing order of how much you should trust
them for *iterating*:

1. **Mollusk bench** (deterministic, fast, repeatable) — the default for this skill.
2. **On-chain / simulation logs** (`consumed N of M compute units`) — ground truth, but
   noisier to iterate against and needs a validator or RPC.
3. **`sol_log_compute_units()`** in-program checkpoints — for attributing CU *within* one
   instruction while you investigate.

---

## 1. Build the program first

The Mollusk harness loads a compiled SBF `.so`. Build it with the Agave toolchain
(**v4.1.0**, `cargo build-sbf`):

```bash
cargo build-sbf            # emits target/deploy/<crate>.so
ls target/deploy/*.so
```

Mollusk finds the `.so` by **name** (no extension) in standard SBF output locations or via
the `SBF_OUT_DIR` env var:

```bash
export SBF_OUT_DIR="$(pwd)/target/deploy"
```

## 2. Benchmark with Mollusk

This skill ships a ready harness in [`tools/bencher`](../tools/bencher) that benches the
example program in [`tools/examples/pda-bench`](../tools/examples/pda-bench). The harness
uses the real `mollusk-svm-bencher` **0.13.4** API:

```rust
use mollusk_svm::Mollusk;
use mollusk_svm_bencher::MolluskComputeUnitBencher;

// 1) Load the compiled program by id + .so basename.
let mollusk = Mollusk::new(&program_id, "pda_bench");

// 2) Bench one or more (name, &instruction, &accounts) cases.
MolluskComputeUnitBencher::new(mollusk)
    .bench(("derive_slow", &ix_slow, &accounts))
    .bench(("derive_fast", &ix_fast, &accounts))
    .must_pass(true)                 // panic if any benched ix errors out
    .out_dir("tools/bencher/out")    // markdown report written here
    .execute();
```

`.execute()` writes **`compute_units.md`** to `out_dir`, a table of `Name | CUs | Delta`,
where `Delta` is the change versus the previously committed run of the same report.

Run it via the command or Make target:

```bash
/profile-cu                 # skill command: build + bench + write/refresh baseline
# or directly:
make bench                  # cargo build-sbf && cargo run -p cu-bencher
```

## 3. On-chain / simulation ground truth

When you need the *real* number (not relative), read the program logs:

```
Program <id> consumed 18760 of 200000 compute units
```

- From a simulation: `simulateTransaction` returns `unitsConsumed` and the logs.
- From a landed tx: the logs are in `getTransaction`.
- Use this to **confirm** a Mollusk-measured win on realistic accounts (and to set the
  `SetComputeUnitLimit` value — see [budget-model.md](budget-model.md)).

> Mollusk CU and on-chain CU agree for the same program + inputs, but real mainnet CU can
> shift with account sizes, CPI-target program versions, and syscall costs across Agave
> releases. Confirm hot numbers on a Surfpool fork — see [limits.md](limits.md).

## 4. In-instruction attribution

To see where CU goes *inside* one instruction, drop checkpoints (they cost a little CU
themselves — remove before shipping):

```rust
use solana_program::log::sol_log_compute_units;

sol_log_compute_units();   // prints remaining CU at this point
// ... suspect code ...
sol_log_compute_units();   // the difference is what that block cost
```

Then read the deltas between consecutive `Program consumption: N units remaining` lines.

---

**Next:** attribute the cost with [interpreting.md](interpreting.md), then pick a pattern
from [patterns.md](patterns.md).
