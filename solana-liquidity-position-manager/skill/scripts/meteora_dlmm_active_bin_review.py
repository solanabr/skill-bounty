#!/usr/bin/env python3
"""Deterministic Meteora DLMM active-bin operations review.

This helper intentionally uses user-provided or fixture data. It does not fetch
Meteora state, decode accounts, build transactions, sign, or submit.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


REQUIRED_FIELDS = ("pair", "active_bin_id", "lower_bin_id", "upper_bin_id")


def validate_inputs(data: dict[str, Any]) -> None:
    missing = [field for field in REQUIRED_FIELDS if data.get(field) in (None, "")]
    if missing:
        raise ValueError(f"missing required field(s): {', '.join(missing)}")
    if int(data["lower_bin_id"]) > int(data["upper_bin_id"]):
        raise ValueError("lower_bin_id must be <= upper_bin_id")


def active_bin_status(active_bin: int, lower_bin: int, upper_bin: int) -> str:
    if active_bin < lower_bin:
        return "below_distribution"
    if active_bin > upper_bin:
        return "above_distribution"
    return "inside_distribution"


def monitoring_urgency(status: str, distance_to_lower: int, distance_to_upper: int) -> str:
    if status != "inside_distribution":
        return "high"
    nearest_edge = min(abs(distance_to_lower), abs(distance_to_upper))
    if nearest_edge <= 2:
        return "high"
    if nearest_edge <= 5:
        return "medium"
    return "low"


def operator_summary(status: str, active_bin: int, lower_bin: int, upper_bin: int) -> str:
    if status == "above_distribution":
        return (
            f"active bin has left the user's liquidity distribution above the upper bin "
            f"({active_bin} > {upper_bin})"
        )
    if status == "below_distribution":
        return (
            f"active bin has left the user's liquidity distribution below the lower bin "
            f"({active_bin} < {lower_bin})"
        )
    return (
        f"active bin remains inside the user's liquidity distribution "
        f"({lower_bin} <= {active_bin} <= {upper_bin})"
    )


def review_options(status: str) -> list[str]:
    if status == "inside_distribution":
        return [
            "hold distribution and continue monitoring active-bin drift",
            "harvest-only after refreshing fee/reward growth",
            "widen distribution only if active-bin volatility exceeds the operator cadence",
        ]
    return [
        "pause any add-liquidity or rebalance execution path",
        "refresh inventory, fees, rewards, bin liquidity, slippage, and transaction-cost inputs",
        "compare widen, recenter, harvest-only, exit, or migrate as explicit human choices",
    ]


def build_review(data: dict[str, Any]) -> dict[str, Any]:
    validate_inputs(data)
    active_bin = int(data["active_bin_id"])
    lower_bin = int(data["lower_bin_id"])
    upper_bin = int(data["upper_bin_id"])
    status = active_bin_status(active_bin, lower_bin, upper_bin)
    distance_to_lower = active_bin - lower_bin
    distance_to_upper = upper_bin - active_bin
    urgency = monitoring_urgency(status, distance_to_lower, distance_to_upper)
    return {
        "review_type": "meteora_dlmm_active_bin_review",
        "protocol": "meteora_dlmm",
        "pair": data["pair"],
        "pool": data.get("pool"),
        "active_bin_id": active_bin,
        "lower_bin_id": lower_bin,
        "upper_bin_id": upper_bin,
        "bin_step_bps": data.get("bin_step_bps"),
        "active_bin_status": status,
        "distance_to_lower_bins": distance_to_lower,
        "distance_to_upper_bins": distance_to_upper,
        "monitoring_urgency": urgency,
        "operator_summary": operator_summary(status, active_bin, lower_bin, upper_bin),
        "net_context": (
            float(data.get("fees", 0))
            + float(data.get("rewards", 0))
            - float(data.get("estimated_il", 0))
            - float(data.get("rebalance_cost", 0))
        ),
        "missing_inputs_before_rebalance": [
            "current token inventory",
            "active-bin liquidity depth around the user distribution",
            "fee/reward growth over the review interval",
            "estimated IL versus HODL",
            "rebalance cost, slippage, and transaction preview",
            "risk profile and human approval threshold",
        ],
        "review_options": review_options(status),
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "requires_human_approval": True,
        },
        "notes": [
            "Uses user-provided active-bin data only; not live protocol state.",
            "This is a deterministic operations replay, not a Meteora account decoder.",
            "Human approval is required before any transaction planning.",
        ],
    }


def as_markdown(review: dict[str, Any]) -> str:
    lines = [
        "## Meteora DLMM Active-Bin Review",
        f"- Pair: {review['pair']}",
        f"- Pool: {review.get('pool') or 'not provided'}",
        f"- Active bin: {review['active_bin_id']}",
        f"- User bin distribution: {review['lower_bin_id']} to {review['upper_bin_id']}",
        f"- Active bin status: {review['active_bin_status']}",
        f"- Distance to lower: {review['distance_to_lower_bins']} bin(s)",
        f"- Distance to upper: {review['distance_to_upper_bins']} bin(s)",
        f"- Monitoring urgency: {review['monitoring_urgency']}",
        f"- Operator summary: {review['operator_summary']}",
        "",
        "## Missing Inputs Before Rebalance",
    ]
    lines.extend(f"- {item}" for item in review["missing_inputs_before_rebalance"])
    lines.extend(["", "## Review Options"])
    lines.extend(f"- {item}" for item in review["review_options"])
    lines.extend(
        [
            "",
            "## Safety Boundary",
            "- Read-only replay input only.",
            "- No private keys, signing, transaction submission, or auto-rebalance.",
            "- Human approval is required before any transaction planning.",
            "",
            "## Notes",
        ]
    )
    lines.extend(f"- {item}" for item in review["notes"])
    return "\n".join(lines)


def load_input(path: str) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser(description="Meteora DLMM active-bin operations review.")
    parser.add_argument("--input-json", required=True, help="Meteora active-bin fixture or user data.")
    parser.add_argument("--format", choices=["json", "markdown"], default="markdown")
    args = parser.parse_args()

    try:
        review = build_review(load_input(args.input_json))
    except (ValueError, json.JSONDecodeError) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "json":
        print(json.dumps(review, indent=2, sort_keys=True))
    else:
        print(as_markdown(review))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
