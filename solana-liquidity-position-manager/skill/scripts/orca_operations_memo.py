#!/usr/bin/env python3
"""Build an operations memo from an Orca live-review JSON payload."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


REQUIRED_FIELDS = (
    "position_account",
    "whirlpool_account",
    "position_context_slot",
    "whirlpool_context_slot",
    "position_links_to_whirlpool",
    "tick_lower_index",
    "tick_upper_index",
    "tick_current_index",
    "range_status",
    "distance_to_upper_ticks",
    "monitoring_urgency",
)


def validate_review(review: dict[str, Any]) -> None:
    missing = [field for field in REQUIRED_FIELDS if field not in review]
    if missing:
        raise ValueError(f"missing live-review field(s): {', '.join(missing)}")
    if not review["position_links_to_whirlpool"]:
        raise ValueError("position does not link to supplied Whirlpool")


def build_memo(review: dict[str, Any]) -> dict[str, Any]:
    validate_review(review)
    missing_inputs = [
        "current token inventory",
        "unclaimed rewards beyond decoded fee counters",
        "fee/reward growth over the review interval",
        "estimated IL versus HODL",
        "rebalance cost, slippage, and transaction preview",
        "risk profile and human approval threshold",
    ]
    options = [
        "hold range and monitor if thesis is unchanged",
        "harvest-only after refreshing fee/reward growth",
        "widen range if boundary risk is too high for the operator cadence",
        "recenter only after inventory, costs, and slippage are refreshed",
        "exit or migrate if range thesis is invalidated",
    ]
    return {
        "memo_type": "orca_position_operations_memo",
        "position_account": review["position_account"],
        "whirlpool_account": review["whirlpool_account"],
        "observed_facts": {
            "endpoint": review.get("endpoint"),
            "commitment": review.get("commitment"),
            "position_context_slot": review["position_context_slot"],
            "whirlpool_context_slot": review["whirlpool_context_slot"],
            "tick_lower_index": review["tick_lower_index"],
            "tick_upper_index": review["tick_upper_index"],
            "tick_current_index": review["tick_current_index"],
            "range_status": review["range_status"],
            "distance_to_upper_ticks": review["distance_to_upper_ticks"],
            "monitoring_urgency": review["monitoring_urgency"],
        },
        "range_health": (
            f"{review['range_status']} at tick {review['tick_current_index']} "
            f"inside [{review['tick_lower_index']}, {review['tick_upper_index']}), "
            f"{review['distance_to_upper_ticks']} tick(s) from upper boundary."
        ),
        "missing_inputs_before_rebalance": missing_inputs,
        "review_options": options,
        "safety": {
            "read_only": True,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "requires_human_approval": True,
        },
        "next_actions": [
            "refresh inventory, fee/reward growth, IL estimate, and cost inputs",
            "choose hold, harvest-only, widen, recenter, or exit as an explicit human decision",
            "use trusted wallet/protocol tooling for any later transaction preview",
        ],
    }


def as_markdown(memo: dict[str, Any]) -> str:
    facts = memo["observed_facts"]
    lines = [
        "## Position Summary",
        f"- Position account: {memo['position_account']}",
        f"- Whirlpool account: {memo['whirlpool_account']}",
        f"- Slots: position {facts['position_context_slot']}, pool {facts['whirlpool_context_slot']}",
        "",
        "## Range Health",
        f"- {memo['range_health']}",
        f"- Monitoring urgency: {facts['monitoring_urgency']}",
        "",
        "## Missing Inputs Before Rebalance",
    ]
    lines.extend(f"- {item}" for item in memo["missing_inputs_before_rebalance"])
    lines.extend(["", "## Review Options"])
    lines.extend(f"- {item}" for item in memo["review_options"])
    lines.extend(
        [
            "",
            "## Safety Boundary",
            "- Read-only memo input only.",
            "- No private keys, signing, transaction submission, or auto-rebalance.",
            "- Human approval is required before any transaction planning.",
            "",
            "## Next Actions",
        ]
    )
    lines.extend(f"- {item}" for item in memo["next_actions"])
    return "\n".join(lines)


def load_review(path: str) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser(description="Build an Orca operations memo from live-review JSON.")
    parser.add_argument("--input-json", required=True, help="Output from orca_live_position_review.py")
    parser.add_argument("--format", choices=["json", "markdown"], default="markdown")
    args = parser.parse_args()

    try:
        memo = build_memo(load_review(args.input_json))
    except (ValueError, json.JSONDecodeError) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "json":
        print(json.dumps(memo, indent=2, sort_keys=True))
    else:
        print(as_markdown(memo))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
