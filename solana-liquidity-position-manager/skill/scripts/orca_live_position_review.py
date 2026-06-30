#!/usr/bin/env python3
"""Live read-only Orca Position review from a Position account address.

The script fetches exactly two accounts through Solana JSON-RPC:

1. the user-provided Orca Whirlpools Position account;
2. the linked Whirlpool account decoded from that Position.

It never signs, submits transactions, scans wallets, or builds rebalance
instructions.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import importlib.util
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable


DEFAULT_RPC_URL = "https://api.mainnet.solana.com"
ORCA_WHIRLPOOLS_PROGRAM_ID = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"
JsonRpc = Callable[[str, str, list[Any], float], Any]


def load_script_module(name: str, filename: str) -> Any:
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), filename)
    spec = importlib.util.spec_from_file_location(name, path)
    if not spec or not spec.loader:
        raise RuntimeError(f"could not load {filename}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


orca_position_decode = load_script_module("orca_position_decode", "orca_position_decode.py")
orca_whirlpool_decode = load_script_module("orca_whirlpool_decode", "orca_whirlpool_decode.py")
orca_real_account_proof = load_script_module("orca_real_account_proof", "orca_real_account_proof.py")


def endpoint_label(endpoint: str) -> str:
    parsed = urllib.parse.urlsplit(endpoint)
    host = parsed.hostname or "unknown-host"
    if parsed.port:
        host = f"{host}:{parsed.port}"
    if parsed.path not in ("", "/") or parsed.query or parsed.username or parsed.password:
        return f"{parsed.scheme}://{host}/<redacted>"
    return f"{parsed.scheme}://{host}"


def json_rpc_request(endpoint: str, method: str, params: list[Any], timeout: float) -> Any:
    payload = json.dumps(
        {"jsonrpc": "2.0", "id": f"orca-live-{method}", "method": method, "params": params}
    ).encode("utf-8")
    request = urllib.request.Request(
        endpoint,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8")
    except urllib.error.URLError as error:
        raise RuntimeError(f"{method} request failed: {error}") from error

    data = json.loads(body)
    if "error" in data:
        raise RuntimeError(f"{method} RPC error: {data['error']}")
    return data["result"]


def account_data_bytes(account: dict[str, Any]) -> bytes:
    raw_data = account.get("data")
    if isinstance(raw_data, list) and raw_data:
        encoded = raw_data[0]
    elif isinstance(raw_data, str):
        encoded = raw_data
    else:
        raise ValueError("account response does not include base64 data")
    return base64.b64decode(encoded, validate=True)


def fetch_account(
    endpoint: str,
    pubkey: str,
    commitment: str,
    timeout: float,
    rpc_request: JsonRpc,
) -> dict[str, Any]:
    result = rpc_request(
        endpoint,
        "getAccountInfo",
        [pubkey, {"encoding": "base64", "commitment": commitment}],
        timeout,
    )
    if not isinstance(result, dict):
        raise ValueError(f"unexpected getAccountInfo response for {pubkey}")
    return {
        "pubkey": pubkey,
        "context_slot": result.get("context", {}).get("slot"),
        "value": result.get("value"),
    }


def validate_orca_account(account: dict[str, Any], label: str) -> None:
    value = account.get("value")
    if value is None:
        raise ValueError(f"{label} account not found: {account['pubkey']}")
    if not isinstance(value, dict):
        raise ValueError(f"{label} account response is not an account object")
    owner = value.get("owner")
    if owner != ORCA_WHIRLPOOLS_PROGRAM_ID:
        raise ValueError(
            f"{label} account owner mismatch: expected {ORCA_WHIRLPOOLS_PROGRAM_ID}, got {owner}"
        )


def build_live_review(
    position_account: str,
    endpoint: str,
    commitment: str,
    timeout: float,
    rpc_request: JsonRpc = json_rpc_request,
) -> dict[str, Any]:
    position_account_response = fetch_account(
        endpoint=endpoint,
        pubkey=position_account,
        commitment=commitment,
        timeout=timeout,
        rpc_request=rpc_request,
    )
    validate_orca_account(position_account_response, "position")
    position = orca_position_decode.decode_position(
        account_data_bytes(position_account_response["value"])
    )

    whirlpool_account = position["whirlpool"]
    whirlpool_account_response = fetch_account(
        endpoint=endpoint,
        pubkey=whirlpool_account,
        commitment=commitment,
        timeout=timeout,
        rpc_request=rpc_request,
    )
    validate_orca_account(whirlpool_account_response, "whirlpool")
    whirlpool = orca_whirlpool_decode.decode_whirlpool(
        account_data_bytes(whirlpool_account_response["value"])
    )

    current_tick = int(whirlpool["tick_current_index"])
    lower_tick = int(position["tick_lower_index"])
    upper_tick = int(position["tick_upper_index"])
    review = {
        "review_type": "live_orca_position_review",
        "endpoint": endpoint_label(endpoint),
        "commitment": commitment,
        "position_account": position_account,
        "whirlpool_account": whirlpool_account,
        "position_context_slot": position_account_response["context_slot"],
        "whirlpool_context_slot": whirlpool_account_response["context_slot"],
        "position_links_to_whirlpool": position["whirlpool"] == whirlpool_account,
        "tick_current_index": current_tick,
        "tick_lower_index": lower_tick,
        "tick_upper_index": upper_tick,
        "range_status": orca_real_account_proof.range_status(current_tick, lower_tick, upper_tick),
        "distance_to_lower_ticks": current_tick - lower_tick,
        "distance_to_upper_ticks": upper_tick - current_tick,
        "tick_spacing": whirlpool["tick_spacing"],
        "pool_liquidity": whirlpool["liquidity"],
        "position_liquidity": position["liquidity"],
        "fee_owed_a": position["fee_owed_a"],
        "fee_owed_b": position["fee_owed_b"],
        "token_mint_a": whirlpool["token_mint_a"],
        "token_mint_b": whirlpool["token_mint_b"],
        "monitoring_urgency": orca_real_account_proof.urgency(
            current_tick, lower_tick, upper_tick
        ),
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "rpc_methods": ["getAccountInfo", "getAccountInfo"],
        },
        "notes": [
            "Fetched live public account data through read-only Solana JSON-RPC.",
            "Fetched only the user-provided Position account and its decoded linked Whirlpool.",
            "This is an operations memo input, not financial advice or execution readiness.",
        ],
    }
    if not review["position_links_to_whirlpool"]:
        raise ValueError("decoded position whirlpool does not match fetched whirlpool account")
    return review


def as_markdown(review: dict[str, Any]) -> str:
    return "\n".join(
        [
            "## Live Orca Position Review",
            f"- Endpoint: {review['endpoint']}",
            f"- Commitment: {review.get('commitment', 'finalized')}",
            f"- Position account: {review['position_account']}",
            f"- Linked Whirlpool account: {review['whirlpool_account']}",
            f"- Account slots: position {review['position_context_slot']}, pool {review['whirlpool_context_slot']}",
            f"- Position links to Whirlpool: {review['position_links_to_whirlpool']}",
            f"- Tick range: {review['tick_lower_index']} to {review['tick_upper_index']}",
            f"- Current pool tick: {review['tick_current_index']}",
            f"- Range status: {review['range_status']}",
            f"- Distance to upper: {review['distance_to_upper_ticks']} tick(s)",
            f"- Monitoring urgency: {review['monitoring_urgency']}",
            "- Recommended use: feed this into the LP operations memo before any rebalance decision.",
            "- Safety: read-only, no private keys, no signing, no transaction submission.",
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Live read-only Orca Position review.")
    parser.add_argument("--position-account", required=True, help="Orca Whirlpools Position account.")
    parser.add_argument("--rpc-url", default=os.environ.get("SOLANA_RPC_URL", DEFAULT_RPC_URL))
    parser.add_argument("--commitment", default="finalized", choices=["processed", "confirmed", "finalized"])
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--format", choices=["json", "markdown"], default="json")
    args = parser.parse_args()

    try:
        review = build_live_review(
            position_account=args.position_account,
            endpoint=args.rpc_url,
            commitment=args.commitment,
            timeout=args.timeout,
        )
    except (ValueError, RuntimeError, json.JSONDecodeError, binascii.Error) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "markdown":
        print(as_markdown(review))
    else:
        print(json.dumps(review, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
