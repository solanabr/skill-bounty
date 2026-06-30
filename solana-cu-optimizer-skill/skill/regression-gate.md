# CU Regression Gate

> Read when: you want a CI check that fails a PR if an instruction's CU regresses. This is
> what makes a CU win *stick*. Uses the skill's zero-dependency diff tool
> [`tools/cu-diff/cu-diff.mjs`](../tools/cu-diff/cu-diff.mjs).

## The idea

1. Commit a **baseline** CU report for your program's benchmarked instructions.
2. On every PR, CI builds, re-benches, and **diffs current vs baseline**.
3. If any instruction's CU rises past the threshold, CI fails — the regression cannot merge
   silently.

This mirrors the discipline of a snapshot test, but for compute units.

## Baseline management

The Mollusk bencher writes `compute_units.md` (a `Name | CUs | Delta` table). The baseline is
simply a committed copy of a known-good report:

```bash
make bench                                   # produces tools/bencher/out/compute_units.md
cp tools/bencher/out/compute_units.md tools/bencher/baseline.md   # commit this
```

Refresh the baseline **intentionally** (and only when a CU change is reviewed and expected),
the same way you would update a committed snapshot. `/profile-cu` writes the baseline on
first run and leaves it alone afterward.

## Thresholds

`cu-diff.mjs` compares each instruction and fails if it regresses past *either* bound
(whichever is larger, to avoid noise on tiny instructions):

| Flag | Default | Meaning |
|------|---------|---------|
| `--max-pct` | `2` | Max allowed % increase per instruction |
| `--max-abs` | `500` | Max allowed absolute CU increase per instruction |

Tune per project. A new instruction in `current` that is absent from `baseline` is reported
but does not fail (it has no prior number); a removed instruction is reported as info.

## Run it

```bash
# after make bench produced a fresh report:
node tools/cu-diff/cu-diff.mjs \
  --baseline tools/bencher/baseline.md \
  --current  tools/bencher/out/compute_units.md \
  --max-pct 2 --max-abs 500
# exit code 0 = within budget, 1 = regression (CI fails)
```

Output is a Markdown table (`Name | baseline | current | Δ | Δ%`) plus a one-line verdict,
suitable for posting as a PR comment.

## Wire it into CI

See [`.github/workflows/bench.yml`](../.github/workflows/bench.yml): it installs the Agave
toolchain (**v4.1.0**), `cargo build-sbf`, runs the bencher, then runs `cu-diff` against the
committed baseline. Keep the workflow green; treat an intentional CU change as a baseline
update in the same PR (reviewers see the Δ).

## When CU legitimately goes up

Sometimes a feature genuinely costs more CU. That is fine — but it should be **visible and
reviewed**, not silent:

1. Make the change; CI fails on the gate.
2. Re-run `make bench`, copy the new report to `baseline.md`, commit it in the same PR.
3. The diff in the baseline file is the reviewer's signal that CU changed and why.

---

**See also:** [interpreting.md](interpreting.md) to read the diff, [measure.md](measure.md)
to produce reports.
