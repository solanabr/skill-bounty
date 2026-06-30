---
description: "Build a Solana program and benchmark its compute units per instruction with Mollusk; write or refresh the CU baseline."
---

You are profiling the compute-unit cost of a Solana program. Establish a trustworthy
baseline before any optimization. Follow these steps.

## Step 1: Confirm the toolchain
```bash
rustc --version
solana --version          # Agave; cargo build-sbf ships with it
node --version            # >= 18 for the diff tool
```
If `cargo build-sbf` is unavailable, install Agave (see skill/resources.md) before continuing.

## Step 2: Build the program for SBF
```bash
# Adjust the manifest path to the program under test.
cargo build-sbf --manifest-path tools/examples/pda-bench/Cargo.toml
ls tools/examples/pda-bench/target/deploy/*.so
```

## Step 3: Run the Mollusk bencher
```bash
# The Makefile sets SBF_OUT_DIR and runs the bencher for the example program:
make bench
cat tools/bencher/out/compute_units.md
```
For your own program, point the bencher's `Mollusk::new(&id, "<so_basename>")` at your `.so`
and add a `.bench((name, &ix, &accounts))` line per instruction (see skill/measure.md).

## Step 4: Establish the baseline (first time only)
```bash
if [ ! -f tools/bencher/baseline.md ]; then
  make baseline      # copies the fresh report to tools/bencher/baseline.md
  echo "Baseline created — commit tools/bencher/baseline.md to enable gating."
else
  echo "Baseline already exists; use /cu-diff to compare, and refresh intentionally."
fi
```

## Step 5: Report
Present a table of instruction → CU, state the toolchain versions used (numbers are
meaningless without them), and note which instruction dominates. Then hand off to
/optimize-cu or attribute the cost with skill/interpreting.md.

---
**Remember**: No optimization without a baseline. Always report the toolchain alongside the numbers.
