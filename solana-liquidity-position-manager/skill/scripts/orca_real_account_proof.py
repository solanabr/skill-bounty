#!/usr/bin/env python3
"""Build a read-only proof from real Orca Position and Whirlpool fixtures."""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path
from typing import Any


def load_script_module(name: str, filename: str) -> Any:
    path = Path(__file__).resolve().with_name(filename)
    spec = importlib.util.spec_from_file_location(name, path)
    if not spec or not spec.loader:
        raise RuntimeError(f"could not load {filename}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


orca_position_decode = load_script_module("orca_position_decode", "orca_position_decode.py")
orca_whirlpool_decode = load_script_module("orca_whirlpool_decode", "orca_whirlpool_decode.py")


def fixture_meta(path: str) -> dict[str, Any]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return {
        "pubkey": data.get("pubkey"),
        "context_slot": data.get("context_slot"),
        "rpc_endpoint_label": data.get("rpc_endpoint_label"),
        "commitment": data.get("commitment"),
        "fetched_at_utc": data.get("fetched_at_utc"),
    }


def range_status(current_tick: int, lower_tick: int, upper_tick: int) -> str:
    if current_tick < lower_tick:
        return "below_range"
    if current_tick >= upper_tick:
        return "above_range"
    return "in_range"


def urgency(current_tick: int, lower_tick: int, upper_tick: int) -> str:
    if range_status(current_tick, lower_tick, upper_tick) != "in_range":
        return "high"
    width = upper_tick - lower_tick
    nearest = min(current_tick - lower_tick, upper_tick - current_tick)
    if nearest <= max(1, int(width * 0.05)):
        return "high"
    if nearest <= max(1, int(width * 0.15)):
        return "medium"
    return "low"


def build_proof(position_fixture: str, whirlpool_fixture: str) -> dict[str, Any]:
    position_meta = fixture_meta(position_fixture)
    whirlpool_meta = fixture_meta(whirlpool_fixture)
    position = orca_position_decode.decode_position(
        orca_position_decode.load_account_data(position_fixture, None)
    )
    whirlpool = orca_whirlpool_decode.decode_whirlpool(
        orca_whirlpool_decode.load_account_data(whirlpool_fixture, None)
    )

    current_tick = int(whirlpool["tick_current_index"])
    lower_tick = int(position["tick_lower_index"])
    upper_tick = int(position["tick_upper_index"])
    proof = {
        "proof_type": "real_orca_position_whirlpool_read_only",
        "position_account": position_meta["pubkey"],
        "whirlpool_account": whirlpool_meta["pubkey"],
        "position_context_slot": position_meta["context_slot"],
        "whirlpool_context_slot": whirlpool_meta["context_slot"],
        "rpc_endpoint_label": position_meta["rpc_endpoint_label"],
        "commitment": position_meta["commitment"],
        "fetched_at_utc": position_meta["fetched_at_utc"],
        "decoded_position_whirlpool": position["whirlpool"],
        "position_links_to_whirlpool": position["whirlpool"] == whirlpool_meta["pubkey"],
        "tick_current_index": current_tick,
        "tick_lower_index": lower_tick,
        "tick_upper_index": upper_tick,
        "range_status": range_status(current_tick, lower_tick, upper_tick),
        "distance_to_lower_ticks": current_tick - lower_tick,
        "distance_to_upper_ticks": upper_tick - current_tick,
        "tick_spacing": whirlpool["tick_spacing"],
        "pool_liquidity": whirlpool["liquidity"],
        "position_liquidity": position["liquidity"],
        "fee_owed_a": position["fee_owed_a"],
        "fee_owed_b": position["fee_owed_b"],
        "monitoring_urgency": urgency(current_tick, lower_tick, upper_tick),
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
        },
        "notes": [
            "Uses saved public mainnet RPC fixtures, not a synthetic account.",
            "Verifies Position account links to the decoded Whirlpool account.",
            "Shows range health from decoded ticks only; it is not financial advice.",
        ],
    }
    validate_linked_accounts(proof)
    return proof


def validate_linked_accounts(proof: dict[str, Any]) -> None:
    if proof["decoded_position_whirlpool"] != proof["whirlpool_account"]:
        raise ValueError("decoded position whirlpool does not match supplied whirlpool account")


def as_markdown(proof: dict[str, Any]) -> str:
    return "\n".join(
        [
            "## Real Orca Account Proof",
            f"- Position account: {proof['position_account']}",
            f"- Whirlpool account: {proof['whirlpool_account']}",
            f"- Finalized slots: position {proof['position_context_slot']}, pool {proof['whirlpool_context_slot']}",
            f"- Position links to Whirlpool: {proof['position_links_to_whirlpool']}",
            f"- Tick range: {proof['tick_lower_index']} to {proof['tick_upper_index']}",
            f"- Current pool tick: {proof['tick_current_index']}",
            f"- Range status: {proof['range_status']}",
            f"- Distance to upper: {proof['distance_to_upper_ticks']} tick(s)",
            f"- Monitoring urgency: {proof['monitoring_urgency']}",
            "- Safety: read-only, no private keys, no signing, no transaction submission.",
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Build a real Orca read-only account proof.")
    parser.add_argument("--position-json", required=True)
    parser.add_argument("--whirlpool-json", required=True)
    parser.add_argument("--format", choices=["json", "markdown"], default="json")
    args = parser.parse_args()

    try:
        proof = build_proof(args.position_json, args.whirlpool_json)
    except (ValueError, json.JSONDecodeError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "markdown":
        print(as_markdown(proof))
    else:
        print(json.dumps(proof, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
