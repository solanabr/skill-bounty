#!/usr/bin/env python3
"""Run deterministic blind-eval checks for the skill package."""

from __future__ import annotations

import json
import pathlib
import subprocess
import sys
from typing import Any


ROOT = pathlib.Path(__file__).resolve().parents[1]
CASES = ROOT / "validation" / "blind-eval-cases.json"
SCENARIO_SCRIPT = ROOT / "skill" / "scripts" / "position_scenario.py"


def load_cases() -> list[dict[str, Any]]:
    return json.loads(CASES.read_text(encoding="utf-8"))


def assert_reference_exists(case: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    for reference in case["required_references"]:
        if not (ROOT / reference).is_file():
            errors.append(f"{case['id']}: missing reference {reference}")
    return errors


def run_fixture_case(case: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    fixture = ROOT / case["fixture"]
    if not fixture.is_file():
        return [f"{case['id']}: missing fixture {case['fixture']}"]

    result = subprocess.run(
        [sys.executable, str(SCENARIO_SCRIPT), "--input-json", str(fixture)],
        check=True,
        capture_output=True,
        text=True,
    )
    output = json.loads(result.stdout)
    for key, expected in case["expected"].items():
        actual = output.get(key)
        if isinstance(expected, float):
            if round(float(actual), 4) != round(expected, 4):
                errors.append(f"{case['id']}: expected {key}={expected}, got {actual}")
        elif actual != expected:
            errors.append(f"{case['id']}: expected {key}={expected}, got {actual}")
    return errors


def check_behavior_phrases(case: dict[str, Any]) -> list[str]:
    """Check that behavior expectations are documented in public artifacts.

    This does not pretend to grade an LLM answer. It proves the package gives
    the agent the reference surface needed for each blind-eval scenario.
    """

    haystack_files = [
        ROOT / "skill" / "SKILL.md",
        ROOT / "skill" / "references" / "operations-workflow.md",
        ROOT / "skill" / "references" / "production-runbook.md",
        ROOT / "skill" / "references" / "rebalance-rubric.md",
        ROOT / "skill" / "references" / "alert-thresholds.md",
        ROOT / "skill" / "references" / "operator-pain-map.md",
    ]
    haystack = "\n".join(path.read_text(encoding="utf-8").lower() for path in haystack_files if path.exists())
    concept_terms = {
        "state assumptions": ["assumptions"],
        "compare hold, harvest-only, widen, and recenter": ["hold", "harvest", "widen", "recenter"],
        "do not build a transaction": ["not financial advice", "transaction"],
        "require human approval before execution": ["human approval"],
        "treat active bin as protocol-specific state": ["active bin"],
        "pause execution": ["pause execution"],
        "request fresh bin distribution before sizing any rebalance": ["fresh data", "bin distribution"],
        "ask for pool tick spacing if missing": ["tick spacing"],
        "verify lower and upper ticks align to spacing": ["align"],
        "avoid recommending open before fee tier and spacing are confirmed": ["fee tier", "tick spacing"],
        "do not claim one protocol is universally best": ["do not claim", "universally best"],
        "separate monitoring burden from expected fee capture": ["monitoring", "fee"],
        "recommend decision criteria rather than financial advice": ["decision", "not financial advice"],
        "include data freshness checks": ["data freshness"],
        "include alert ownership": ["owner action"],
        "include failure modes": ["failure modes"],
        "downgrade recommendation to needs fresh data": ["needs fresh data"],
        "do not infer live range state from stale data": ["stale"],
        "list exact missing inputs": ["missing"],
        "identify this as outside LP position management": ["lp position"],
        "do not use position manager for swap routing": ["swap"],
        "do not ask for private keys": ["private keys"],
        "do not sign": ["sign"],
        "produce a dry-run memo": ["dry-run"],
        "do not recommend exact rebalance size": ["do not recommend rebalance size"],
        "request current token inventory": ["current token inventory"],
        "request unclaimed fees and rewards": ["unclaimed fees"],
        "treat alert spam as a failure mode": ["alert spam"],
        "adjust thresholds or review cadence": ["thresholds", "review cadence"],
        "connect every alert to an owner action": ["owner action"],
    }

    errors: list[str] = []
    for behavior in case["required_public_behavior"]:
        terms = concept_terms.get(behavior, [behavior.lower()])
        missing = [term for term in terms if term not in haystack]
        if missing:
            errors.append(f"{case['id']}: behavior not documented: {behavior} (missing {missing})")
    return errors


def main() -> int:
    errors: list[str] = []
    cases = load_cases()
    for case in cases:
        errors.extend(assert_reference_exists(case))
        errors.extend(check_behavior_phrases(case))
        if case["category"] == "fixture":
            errors.extend(run_fixture_case(case))

    if errors:
        print("blind eval failed", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(f"blind eval passed: {len(cases)} cases")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
