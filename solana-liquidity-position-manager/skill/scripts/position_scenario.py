#!/usr/bin/env python3
"""CLMM/DLMM position scenario helper.

This script intentionally avoids live protocol data. It turns user-provided
numbers into a conservative, repeatable operating report for agent workflows.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path


RISK_THRESHOLDS = {
    "conservative": (0.20, 0.35),
    "balanced": (0.10, 0.25),
    "active": (0.05, 0.15),
}

REQUIRED_FIELDS = ("protocol", "pair", "current_price", "lower_price", "upper_price")


def pct_distance(current: float, boundary: float) -> float:
    if current == 0:
        return 0.0
    return ((boundary - current) / current) * 100.0


def range_width(lower: float, upper: float) -> float:
    return upper - lower


def range_position_pct(current: float, lower: float, upper: float) -> float:
    return ((current - lower) / range_width(lower, upper)) * 100.0


def status(current: float, lower: float, upper: float) -> str:
    if current < lower:
        return "below_range"
    if current > upper:
        return "above_range"
    return "in_range"


def nearest_boundary(current: float, lower: float, upper: float) -> str:
    lower_gap = abs(current - lower)
    upper_gap = abs(upper - current)
    return "lower" if lower_gap <= upper_gap else "upper"


def edge_ratio(current: float, lower: float, upper: float) -> float:
    width = range_width(lower, upper)
    if width <= 0:
        raise ValueError("lower_price must be lower than upper_price")
    lower_gap = current - lower
    upper_gap = upper - current
    return min(lower_gap, upper_gap) / width


def urgency(current: float, lower: float, upper: float, risk_profile: str = "balanced") -> str:
    state = status(current, lower, upper)
    if state != "in_range":
        return "high"
    high_cutoff, medium_cutoff = RISK_THRESHOLDS[risk_profile]
    ratio = edge_ratio(current, lower, upper)
    if ratio <= high_cutoff:
        return "high"
    if ratio <= medium_cutoff:
        return "medium"
    return "low"


def net_context_label(net_context: float) -> str:
    if net_context > 0:
        return "fees_rewards_exceed_estimated_drag"
    if net_context < 0:
        return "estimated_drag_exceeds_fees_rewards"
    return "balanced"


def rebalance_bias(state: str, monitoring_urgency: str, net_context: float) -> str:
    if state != "in_range":
        return "review_recenter_widen_exit"
    if monitoring_urgency == "high":
        return "prepare_rebalance_or_widen_plan"
    if net_context < 0:
        return "review_fee_il_tradeoff_before_adding_liquidity"
    return "monitor_and_collect_more_data"


def alert_plan(protocol: str, unit: str, risk_profile: str, state: str) -> list[str]:
    high_cutoff, medium_cutoff = RISK_THRESHOLDS[risk_profile]
    boundary_pct = int(high_cutoff * 100)
    warning_pct = int(medium_cutoff * 100)
    alerts = [
        f"Warn when current {unit} is within {warning_pct}% of either range boundary.",
        f"Escalate when current {unit} is within {boundary_pct}% of either range boundary.",
        f"Escalate immediately if current {unit} exits the range.",
        "Track whether fees/rewards are still growing over the review interval.",
        "Escalate if estimated IL exceeds the user-defined loss budget.",
    ]
    if protocol == "raydium":
        alerts.append("Before opening or changing a position, verify tick spacing for the pool fee tier.")
    if protocol == "meteora":
        alerts.append("Track whether the active bin leaves the user's liquidity distribution.")
    if state != "in_range":
        alerts.append("Pause execution and produce a human approval memo before any rebalance transaction.")
    return alerts


def safe_next_actions(state: str, monitoring_urgency: str) -> list[str]:
    if state != "in_range":
        return [
            "Fetch current token inventory and unclaimed fees/rewards.",
            "Compare hold, recenter, widen, harvest-only, and exit paths.",
            "Draft a human approval memo before building any transaction.",
        ]
    if monitoring_urgency == "high":
        return [
            "Set a near-boundary alert now.",
            "Model harvest-only versus widen versus recenter before price exits the range.",
            "Define the exact trigger that would justify a rebalance.",
        ]
    if monitoring_urgency == "medium":
        return [
            "Set a warning alert at the current boundary band.",
            "Review harvest-only versus widen versus recenter if the warning alert fires again.",
            "Refresh fees, rewards, IL estimate, and transaction-cost inputs before any rebalance memo.",
        ]
    return [
        "Continue scheduled monitoring.",
        "Recompute fee-versus-IL context on the next review interval.",
        "Avoid changing range unless the user's risk profile or market thesis changes.",
    ]


def validate_inputs(data: dict[str, object]) -> None:
    missing = [field for field in REQUIRED_FIELDS if data.get(field) in (None, "")]
    if missing:
        raise ValueError(f"missing required field(s): {', '.join(missing)}")
    if data["protocol"] not in {"orca", "raydium", "meteora", "generic"}:
        raise ValueError("protocol must be one of: orca, raydium, meteora, generic")
    if data.get("risk_profile", "balanced") not in RISK_THRESHOLDS:
        raise ValueError("risk_profile must be one of: conservative, balanced, active")
    if float(data["lower_price"]) >= float(data["upper_price"]):
        raise ValueError("lower_price must be lower than upper_price")


def build_report(data: dict[str, object]) -> dict[str, object]:
    validate_inputs(data)
    protocol = str(data["protocol"])
    risk_profile = str(data.get("risk_profile", "balanced"))
    unit = str(data.get("unit", "price"))
    current = float(data["current_price"])
    lower = float(data["lower_price"])
    upper = float(data["upper_price"])
    fees = float(data.get("fees", 0.0))
    rewards = float(data.get("rewards", 0.0))
    estimated_il = float(data.get("estimated_il", 0.0))
    rebalance_cost = float(data.get("rebalance_cost", 0.0))

    state = status(current, lower, upper)
    monitoring_urgency = urgency(current, lower, upper, risk_profile)
    net_context = fees + rewards - estimated_il - rebalance_cost
    return {
        "protocol": protocol,
        "pair": data["pair"],
        "unit": unit,
        "risk_profile": risk_profile,
        "status": state,
        "monitoring_urgency": monitoring_urgency,
        "nearest_boundary": nearest_boundary(current, lower, upper),
        "range_position_pct": round(range_position_pct(current, lower, upper), 4),
        "distance_to_lower_pct": round(abs(pct_distance(current, lower)), 4),
        "distance_to_upper_pct": round(abs(pct_distance(current, upper)), 4),
        "fees": fees,
        "rewards": rewards,
        "estimated_il": estimated_il,
        "rebalance_cost": rebalance_cost,
        "net_context": round(net_context, 4),
        "net_context_label": net_context_label(net_context),
        "rebalance_bias": rebalance_bias(state, monitoring_urgency, net_context),
        "alert_plan": alert_plan(protocol, unit, risk_profile, state),
        "safe_next_actions": safe_next_actions(state, monitoring_urgency),
        "notes": [
            "Uses user-provided inputs only; not live protocol data.",
            "Net context is fees + rewards - estimated_il - rebalance_cost.",
            "This is analysis support, not financial advice.",
        ],
    }


def load_input(path: str | None) -> dict[str, object]:
    if not path:
        return {}
    with Path(path).open("r", encoding="utf-8") as handle:
        return json.load(handle)


def as_markdown(report: dict[str, object]) -> str:
    lines = [
        "## Position Summary",
        f"- Protocol: {report['protocol']}",
        f"- Pair: {report['pair']}",
        f"- Status: {report['status']}",
        f"- Monitoring urgency: {report['monitoring_urgency']}",
        f"- Rebalance bias: {report['rebalance_bias']}",
        "",
        "## Range Health",
        f"- Nearest boundary: {report['nearest_boundary']}",
        f"- Range position: {report['range_position_pct']}%",
        f"- Distance to lower: {report['distance_to_lower_pct']}%",
        f"- Distance to upper: {report['distance_to_upper_pct']}%",
        "",
        "## Fees, Rewards, And IL Context",
        f"- Fees: {report['fees']}",
        f"- Rewards: {report['rewards']}",
        f"- Estimated IL: {report['estimated_il']}",
        f"- Rebalance cost: {report['rebalance_cost']}",
        f"- Net context: {report['net_context']} ({report['net_context_label']})",
        "",
        "## Alert Plan",
    ]
    lines.extend(f"- {item}" for item in report["alert_plan"])
    lines.extend(["", "## Safe Next Actions"])
    lines.extend(f"- {item}" for item in report["safe_next_actions"])
    lines.extend(["", "## Notes"])
    lines.extend(f"- {item}" for item in report["notes"])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Summarize CLMM/DLMM position scenario.")
    parser.add_argument("--input-json", help="Load scenario inputs from a JSON fixture.")
    parser.add_argument("--protocol", choices=["orca", "raydium", "meteora", "generic"])
    parser.add_argument("--pair")
    parser.add_argument("--unit", choices=["price", "tick", "bin"], default=None)
    parser.add_argument("--risk-profile", choices=sorted(RISK_THRESHOLDS), default=None)
    parser.add_argument("--current-price", type=float)
    parser.add_argument("--lower-price", type=float)
    parser.add_argument("--upper-price", type=float)
    parser.add_argument("--fees", type=float)
    parser.add_argument("--rewards", type=float)
    parser.add_argument("--estimated-il", type=float)
    parser.add_argument("--rebalance-cost", type=float)
    parser.add_argument("--format", choices=["json", "markdown"], default="json")
    args = parser.parse_args()

    data = load_input(args.input_json)
    for key, value in vars(args).items():
        if key in {"input_json", "format"}:
            continue
        if value is not None:
            data[key] = value

    try:
        result = build_report(data)
    except ValueError as error:
        raise SystemExit(str(error)) from error

    if args.format == "markdown":
        print(as_markdown(result))
    else:
        print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
