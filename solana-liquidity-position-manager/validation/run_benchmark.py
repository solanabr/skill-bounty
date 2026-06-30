#!/usr/bin/env python3
"""Run an offline quantified benchmark for judge-facing skill behavior."""

from __future__ import annotations

import json
import pathlib
from typing import Any


ROOT = pathlib.Path(__file__).resolve().parents[1]
CASES_PATH = ROOT / "validation" / "benchmark-cases.json"


def load_cases() -> list[dict[str, Any]]:
    return json.loads(CASES_PATH.read_text(encoding="utf-8"))


def score_output(output: str, required_terms: list[str]) -> tuple[int, list[str]]:
    lower = output.lower()
    missing = [term for term in required_terms if term.lower() not in lower]
    return len(required_terms) - len(missing), missing


def main() -> int:
    cases = load_cases()
    baseline_score = 0
    skill_score = 0
    total = 0
    failures: list[str] = []

    for case in cases:
        required_terms = case["required_terms"]
        total += len(required_terms)
        baseline_case_score, _ = score_output(case["baseline_output"], required_terms)
        skill_case_score, skill_missing = score_output(case["skill_output"], required_terms)
        baseline_score += baseline_case_score
        skill_score += skill_case_score
        if skill_missing:
            failures.append(f"{case['id']}: skill output missing {skill_missing}")

    baseline_pct = baseline_score / total
    skill_pct = skill_score / total
    improvement = skill_pct - baseline_pct

    print(
        "benchmark result: "
        f"baseline {baseline_score}/{total} ({baseline_pct:.0%}), "
        f"skill {skill_score}/{total} ({skill_pct:.0%}), "
        f"improvement {improvement:.0%}"
    )

    if failures:
        for failure in failures:
            print(failure)
        return 1

    if skill_pct < 0.90:
        print("skill score below 90% threshold")
        return 1
    if improvement < 0.40:
        print("skill improvement below 40 percentage-point threshold")
        return 1

    print(f"benchmark passed: baseline {baseline_score}/{total}, skill {skill_score}/{total}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
