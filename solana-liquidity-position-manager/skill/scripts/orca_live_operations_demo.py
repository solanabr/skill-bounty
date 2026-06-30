#!/usr/bin/env python3
"""Live Orca Position review followed by deterministic operations memo."""

from __future__ import annotations

import argparse
import binascii
import importlib.util
import json
import os
import sys
from typing import Any


DEFAULT_POSITION_ACCOUNT = "115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea"


def load_script_module(name: str, filename: str) -> Any:
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), filename)
    spec = importlib.util.spec_from_file_location(name, path)
    if not spec or not spec.loader:
        raise RuntimeError(f"could not load {filename}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


orca_live_position_review = load_script_module(
    "orca_live_position_review", "orca_live_position_review.py"
)
orca_operations_memo = load_script_module("orca_operations_memo", "orca_operations_memo.py")


def build_demo(
    position_account: str,
    endpoint: str,
    commitment: str,
    timeout: float,
    rpc_request: Any = orca_live_position_review.json_rpc_request,
) -> dict[str, Any]:
    review = orca_live_position_review.build_live_review(
        position_account=position_account,
        endpoint=endpoint,
        commitment=commitment,
        timeout=timeout,
        rpc_request=rpc_request,
    )
    memo = orca_operations_memo.build_memo(review)
    return {
        "demo_type": "live_orca_operations_demo",
        "review": review,
        "memo": memo,
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "requires_human_approval": True,
        },
    }


def as_markdown(demo: dict[str, Any]) -> str:
    return "\n\n".join(
        [
            orca_live_position_review.as_markdown(demo["review"]),
            orca_operations_memo.as_markdown(demo["memo"]),
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Live read-only Orca review followed by operations memo."
    )
    parser.add_argument(
        "--position-account",
        default=DEFAULT_POSITION_ACCOUNT,
        help="Orca Whirlpools Position account.",
    )
    parser.add_argument(
        "--rpc-url",
        default=os.environ.get("SOLANA_RPC_URL", orca_live_position_review.DEFAULT_RPC_URL),
    )
    parser.add_argument("--commitment", default="finalized", choices=["processed", "confirmed", "finalized"])
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--format", choices=["json", "markdown"], default="markdown")
    args = parser.parse_args()

    try:
        demo = build_demo(
            position_account=args.position_account,
            endpoint=args.rpc_url,
            commitment=args.commitment,
            timeout=args.timeout,
        )
    except (ValueError, RuntimeError, json.JSONDecodeError, binascii.Error) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "json":
        print(json.dumps(demo, indent=2, sort_keys=True))
    else:
        print(as_markdown(demo))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
