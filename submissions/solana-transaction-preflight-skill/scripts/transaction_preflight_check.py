#!/usr/bin/env python3
"""Generate a markdown preflight risk register from a Solana transaction plan."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def finding(severity: str, area: str, text: str, action: str) -> dict[str, str]:
    return {"severity": severity, "area": area, "finding": text, "action": action}


def load_plan(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict):
        raise ValueError("transaction plan must be a JSON object")
    return data


def assess(plan: dict[str, Any]) -> list[dict[str, str]]:
    results: list[dict[str, str]] = []
    cluster = str(plan.get("cluster", "")).strip()
    if cluster != "mainnet-beta":
        results.append(
            finding(
                "medium",
                "cluster",
                f"Plan cluster is `{cluster or 'missing'}`, not `mainnet-beta`.",
                "Confirm whether this is a mainnet preflight or an early rehearsal.",
            )
        )

    simulation = plan.get("simulation", {}) if isinstance(plan.get("simulation"), dict) else {}
    if not simulation.get("performed"):
        results.append(
            finding(
                "high",
                "simulation",
                "No successful transaction simulation is recorded.",
                "Simulate the final transaction on the intended cluster before signing.",
            )
        )
    elif simulation.get("err") not in (None, "null"):
        results.append(
            finding(
                "critical",
                "simulation",
                f"Simulation returned error `{simulation.get('err')}`.",
                "Fix the failing instruction path and re-simulate before signing.",
            )
        )
    if simulation.get("performed") and not simulation.get("logs_reviewed"):
        results.append(
            finding(
                "medium",
                "simulation",
                "Simulation logs are not marked as reviewed.",
                "Review logs for program errors, custom error codes, and compute exhaustion.",
            )
        )
    if simulation.get("performed") and not simulation.get("account_diffs_reviewed"):
        results.append(
            finding(
                "medium",
                "simulation",
                "Account diffs are not marked as reviewed.",
                "Review expected lamport, token, ownership, and created-account changes.",
            )
        )

    signers = plan.get("signers", {}) if isinstance(plan.get("signers"), dict) else {}
    expected_signers = signers.get("expected", [])
    if not expected_signers:
        results.append(
            finding(
                "high",
                "signers",
                "Expected signer set is missing.",
                "List every signer and why it is required before requesting wallet approval.",
            )
        )
    if signers.get("unexpected_allowed"):
        results.append(
            finding(
                "high",
                "signers",
                "Plan allows unexpected signers.",
                "Require an exact signer allowlist for pre-sign review.",
            )
        )
    if expected_signers and not signers.get("hardware_or_multisig"):
        results.append(
            finding(
                "medium",
                "custody",
                "Signer custody is not marked as hardware wallet or multisig.",
                "Use hardware, multisig, or policy-controlled signing for treasury authority.",
            )
        )

    accounts = plan.get("accounts", {}) if isinstance(plan.get("accounts"), dict) else {}
    writable_count = accounts.get("writable_count")
    if writable_count is None:
        results.append(
            finding(
                "medium",
                "accounts",
                "Writable account count is missing.",
                "Review the exact writable account list, including lookup-table accounts.",
            )
        )
    elif isinstance(writable_count, int) and writable_count > 12:
        results.append(
            finding(
                "medium",
                "accounts",
                f"Writable account count is high (`{writable_count}`).",
                "Confirm each writable account is expected and visible to the signer.",
            )
        )
    if not accounts.get("new_token_accounts"):
        results.append(
            finding(
                "low",
                "token accounts",
                "No new token-account assumptions are documented.",
                "Confirm ATAs already exist or are created in the transaction.",
            )
        )

    compute = plan.get("compute", {}) if isinstance(plan.get("compute"), dict) else {}
    unit_limit = compute.get("unit_limit")
    units_used = compute.get("simulation_units_consumed")
    if not unit_limit or not units_used:
        results.append(
            finding(
                "medium",
                "compute",
                "Compute unit limit or simulated units consumed is missing.",
                "Record simulation units and set an intentional compute budget.",
            )
        )
    elif isinstance(unit_limit, int) and isinstance(units_used, int) and unit_limit < int(units_used * 1.1):
        results.append(
            finding(
                "medium",
                "compute",
                f"Compute limit `{unit_limit}` leaves less than 10% buffer over simulated `{units_used}` units.",
                "Increase compute budget or re-simulate under realistic account state.",
            )
        )
    if compute.get("unit_price_micro_lamports") in (None, 0):
        results.append(
            finding(
                "low",
                "fees",
                "Priority fee is missing or zero.",
                "Confirm this is acceptable for the transaction urgency and network conditions.",
            )
        )

    execution = plan.get("execution", {}) if isinstance(plan.get("execution"), dict) else {}
    slippage = execution.get("max_slippage_bps")
    if slippage is None:
        results.append(
            finding(
                "high",
                "execution",
                "Maximum slippage is missing.",
                "Define slippage or minimum-output controls for swaps and liquidity operations.",
            )
        )
    elif isinstance(slippage, int) and slippage > 100:
        results.append(
            finding(
                "medium",
                "execution",
                f"Maximum slippage is high (`{slippage}` bps).",
                "Confirm the threshold is intentional and documented for the signer.",
            )
        )
    blockhash_age = execution.get("blockhash_age_seconds")
    if blockhash_age is None:
        results.append(
            finding(
                "medium",
                "timing",
                "Blockhash age is missing.",
                "Refresh or confirm the recent blockhash close to signing time.",
            )
        )
    elif isinstance(blockhash_age, int) and blockhash_age > 60:
        results.append(
            finding(
                "medium",
                "timing",
                f"Blockhash age is `{blockhash_age}` seconds.",
                "Rebuild with a fresh recent blockhash before signing.",
            )
        )
    if not execution.get("abort_conditions"):
        results.append(
            finding(
                "medium",
                "execution",
                "Abort conditions are missing.",
                "Define when to stop, rebuild, or re-simulate instead of retrying blindly.",
            )
        )

    return results


def verdict(results: list[dict[str, str]]) -> str:
    severities = {item["severity"] for item in results}
    if "critical" in severities or "high" in severities:
        return "Not ready"
    if results:
        return "Ready with caveats"
    return "Ready"


def render(results: list[dict[str, str]]) -> str:
    lines = [f"# Solana Transaction Preflight Report", "", f"**Verdict:** {verdict(results)}", ""]
    if not results:
        lines.extend(["No preflight gaps were detected in the structured plan.", ""])
        return "\n".join(lines)
    lines.extend(["| Severity | Area | Finding | Recommended action |", "| --- | --- | --- | --- |"])
    for item in results:
        lines.append(
            f"| {item['severity']} | {item['area']} | {item['finding']} | {item['action']} |"
        )
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", required=True, type=Path, help="Path to transaction plan JSON")
    args = parser.parse_args()
    plan = load_plan(args.plan)
    print(render(assess(plan)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
