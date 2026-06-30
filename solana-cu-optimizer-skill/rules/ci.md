---
globs:
  - ".github/workflows/**"
  - "Makefile"
  - "tools/bencher/baseline.md"
---

# CU Gate & CI Hygiene

These rules apply when editing the bench/eval workflows, the Makefile, or the committed CU
baseline. The point of the gate is to make CU wins durable — keep it honest.

## Baselines

### NEVER commit a fabricated baseline

```
# BAD - hand-typed numbers that were never measured
| derive_fast | 1651 | - |     # guessed

# GOOD - baseline produced by `make baseline` on a real toolchain, then committed
```

The baseline must always be the output of a real `make bench` run. If you cannot build,
do not invent one — leave it unseeded and let CI seed it (see .github/workflows/bench.yml).

### Refresh the baseline intentionally, in the same PR as the CU change

```bash
make baseline
git add tools/bencher/baseline.md   # reviewers see the Δ and why
```

## Thresholds

### NEVER widen a threshold to hide a regression

```yaml
# BAD - silently raising the gate to make red turn green
--max-pct 50 --max-abs 50000

# GOOD - keep tight defaults; treat a real increase as a reviewed baseline update
--max-pct 2 --max-abs 500
```

## Toolchain pinning

### ALWAYS pin the Agave/Rust versions the gate runs on

```yaml
# Absolute CU shifts across runtime versions — pin so the baseline stays comparable.
sh -c "$(curl -sSfL https://release.anza.xyz/v4.1.0/install)"
```

Document the versions in skill/resources.md and bump them deliberately.

---

**Remember**: The gate's only value is its honesty. A green check must mean "CU did not regress," never "we lowered the bar."
