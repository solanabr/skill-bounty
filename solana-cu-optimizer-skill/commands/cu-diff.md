---
description: "Compare a program's current CU report against the committed baseline and fail on a regression past threshold."
---

You are checking for compute-unit regressions. This is the gate that makes a CU win stick.

## Step 1: Produce a fresh report
```bash
make bench            # build-sbf + Mollusk bencher -> tools/bencher/out/compute_units.md
```

## Step 2: Diff against the baseline
```bash
node tools/cu-diff/cu-diff.mjs \
  --baseline tools/bencher/baseline.md \
  --current  tools/bencher/out/compute_units.md \
  --max-pct 2 --max-abs 500
echo "exit=$?"   # 0 = within budget, 1 = regression, 2 = usage/parse error
```
The tool fails an instruction only if it regresses past `max(--max-abs CU, --max-pct %)`,
so tiny instructions are not tripped by noise. New/removed instructions are reported but
do not fail.

## Step 3: Interpret the verdict
- **Exit 0** → within budget. Done.
- **Exit 1** → a regression. Decide:
  - **Unintended?** Find and fix the cause (skill/interpreting.md), then re-run.
  - **Intended** (a feature legitimately costs more CU)? Refresh the baseline *in the same
    PR* so reviewers see the change:
    ```bash
    make baseline      # cp current -> baseline.md
    git add tools/bencher/baseline.md
    ```

## Step 4: Wire it into CI (once)
See `.github/workflows/bench.yml` — it runs this exact diff on every PR. Keep it green.

---
**Remember**: A baseline refresh is a reviewed, intentional act — never silently widen the threshold to hide a regression.
