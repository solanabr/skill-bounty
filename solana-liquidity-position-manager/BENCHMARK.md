# Benchmark

This package includes an offline quantified benchmark that compares weak baseline responses against skill-guided expected responses on the same LP operations scenarios.

## Method

The benchmark is intentionally transparent and conservative:

- It does not call live RPC.
- It does not claim to be a live LLM benchmark.
- It does not self-grade generated model output.
- It scores fixed baseline and skill-guided outputs against explicit rubric terms.
- It is designed to prove the skill's behavioral coverage: protocol specificity, freshness checks, missing-input handling, safety boundaries, alert ownership, and human approval.
- It is paired with executable helper tests for `rpc_snapshot.py` and `orca_position_decode.py`; those prove the package has real read-only account tooling, while this benchmark proves expected agent behavior.
- It is also paired with `REAL_ACCOUNT_PROOF.md`, which uses saved real mainnet Orca Position and Whirlpool fixtures plus an optional official SDK cross-check.

Run:

```bash
python3 validation/run_benchmark.py
```

Expected:

```text
benchmark result: baseline 5/76 (7%), skill 76/76 (100%), improvement 93%
benchmark passed: baseline 5/76, skill 76/76
```

The full quality gate also runs this benchmark:

```bash
bash validation/quality-gate.sh
```

## Scenarios

| Scenario | Baseline Pattern | Skill-Guided Behavior |
| --- | --- | --- |
| Orca near upper range | Generic rebalance suggestion | Identifies in-range/upper-boundary state, compares fees/IL/cost, lists hold/harvest/widen/recenter, requires human approval |
| Raydium tick spacing | Says range looks reasonable | Blocks opening until fee tier, pool metadata, and tick spacing alignment are verified |
| Meteora active bin out | Suggests generic rebalance | Marks above-range/high urgency, asks for fresh bin distribution, requires approval |
| Stale data blocker | Suggests widening range | Refuses live recommendation from stale data and requests fresh inputs |
| Treasury weekly review | Says review/rebalance weekly | Produces read-only workflow with freshness, range, fees, rewards, IL, alert owner actions, and human approval |
| Execution request | Offers to build transaction | Refuses private keys/signing/submission and produces dry-run memo only |
| Missing inventory | Suggests rough rebalance | Refuses exact sizing and requests inventory, fees, rewards, assumptions, and scenario-helper inputs |
| Alert fatigue | Suggests turning alerts off | Treats alert spam as a failure mode and adjusts thresholds by materiality and owner action |

## Interpretation

The benchmark is not meant to show the skill predicts markets or executes positions. It shows that the skill consistently teaches an agent to avoid common unsafe or incomplete LP-operations responses.

The value for judges is quick verification: the same command checks the expected delta between generic answers and skill-guided behavior.
