#!/usr/bin/env python3
"""Live read-only Meteora DLMM pool review from Meteora's public Data API."""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable


DEFAULT_API_URL = "https://dlmm.datapi.meteora.ag/pools"
DEFAULT_POOL_ADDRESS = "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6"
ApiFetch = Callable[[str, int, float], dict[str, Any]]


def fetch_pool_page(api_url: str, page_size: int, timeout: float) -> dict[str, Any]:
    query = urllib.parse.urlencode({"page": 1, "page_size": page_size})
    separator = "&" if "?" in api_url else "?"
    request = urllib.request.Request(
        f"{api_url}{separator}{query}",
        headers={"Accept": "application/json", "User-Agent": "solana-liquidity-position-manager"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8")
    except urllib.error.URLError as error:
        raise RuntimeError(f"Meteora pool API request failed: {error}") from error
    return json.loads(body)


def load_payload(path: str) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def find_pool(payload: dict[str, Any], pool_address: str) -> dict[str, Any]:
    pools = payload.get("data")
    if not isinstance(pools, list):
        raise ValueError("Meteora API payload missing data array")
    for pool in pools:
        if isinstance(pool, dict) and pool.get("address") == pool_address:
            return pool
    raise ValueError(f"pool address not found in fetched Meteora page: {pool_address}")


def required_float(pool: dict[str, Any], field: str) -> float:
    value = pool.get(field)
    if value is None:
        raise ValueError(f"Meteora pool missing field: {field}")
    return float(value)


def build_review_from_payload(payload: dict[str, Any], pool_address: str) -> dict[str, Any]:
    pool = find_pool(payload, pool_address)
    pool_config = pool.get("pool_config") or {}
    token_x = pool.get("token_x") or {}
    token_y = pool.get("token_y") or {}
    volume = pool.get("volume") or {}
    fees = pool.get("fees") or {}
    bin_step = int(pool_config.get("bin_step"))
    return {
        "review_type": "meteora_dlmm_live_pool_review",
        "proof_level": "pool_level",
        "source": "https://dlmm.datapi.meteora.ag/pools",
        "pool_address": pool_address,
        "pair": pool.get("name"),
        "token_x": {
            "symbol": token_x.get("symbol"),
            "mint": token_x.get("address"),
            "verified": bool(token_x.get("is_verified")),
        },
        "token_y": {
            "symbol": token_y.get("symbol"),
            "mint": token_y.get("address"),
            "verified": bool(token_y.get("is_verified")),
        },
        "reserve_x": pool.get("reserve_x"),
        "reserve_y": pool.get("reserve_y"),
        "bin_step": bin_step,
        "base_fee_pct": float(pool_config.get("base_fee_pct", 0)),
        "dynamic_fee_pct": float(pool.get("dynamic_fee_pct", 0)),
        "protocol_fee_pct": float(pool_config.get("protocol_fee_pct", 0)),
        "tvl": required_float(pool, "tvl"),
        "current_price": required_float(pool, "current_price"),
        "volume_24h": float(volume.get("24h", 0)),
        "fees_24h": float(fees.get("24h", 0)),
        "is_blacklisted": bool(pool.get("is_blacklisted")),
        "missing_inputs_before_position_memo": [
            "user position account or wallet",
            "active bin and user bin distribution for the specific position",
            "current token inventory",
            "unclaimed fees and rewards for the user's position",
            "estimated IL versus HODL",
            "rebalance cost, slippage, and transaction preview",
            "human approval threshold",
        ],
        "review_options": [
            "use this pool proof as current context only",
            "fetch user-specific position/bin data before any position memo",
            "compare hold, widen, recenter, harvest-only, exit, or migrate after user inputs are present",
        ],
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "requires_human_approval": True,
        },
        "notes": [
            "Pool-level proof, not a user-position account proof.",
            "Uses Meteora's public Data API; no wallet scan, private keys, signing, or transaction submission.",
            "Human approval is required before any transaction planning.",
        ],
    }


def build_live_review(
    pool_address: str,
    api_url: str,
    page_size: int,
    timeout: float,
    api_fetch: ApiFetch = fetch_pool_page,
) -> dict[str, Any]:
    return build_review_from_payload(api_fetch(api_url, page_size, timeout), pool_address)


def as_markdown(review: dict[str, Any]) -> str:
    lines = [
        "## Meteora DLMM Live Pool Review",
        f"- Proof level: Pool-level proof",
        f"- Source: {review['source']}",
        f"- Pool: {review['pool_address']}",
        f"- Pair: {review['pair']}",
        f"- Tokens: {review['token_x']['symbol']} / {review['token_y']['symbol']}",
        f"- Bin step: {review['bin_step']} bps",
        f"- Current price: {review['current_price']}",
        f"- TVL: {review['tvl']}",
        f"- 24h volume: {review['volume_24h']}",
        f"- 24h fees: {review['fees_24h']}",
        f"- Dynamic fee: {review['dynamic_fee_pct']}%",
        f"- Blacklisted: {review['is_blacklisted']}",
        "",
        "## Missing Inputs Before Position Memo",
    ]
    lines.extend(f"- {item}" for item in review["missing_inputs_before_position_memo"])
    lines.extend(["", "## Review Options"])
    lines.extend(f"- {item}" for item in review["review_options"])
    lines.extend(
        [
            "",
            "## Safety Boundary",
            "- Read-only pool context only.",
            "- No private keys, signing, transaction submission, or auto-rebalance.",
            "- Human approval is required before any transaction planning.",
            "",
            "## Notes",
        ]
    )
    lines.extend(f"- {item}" for item in review["notes"])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Live read-only Meteora DLMM pool review.")
    parser.add_argument("--pool-address", default=DEFAULT_POOL_ADDRESS)
    parser.add_argument("--api-url", default=DEFAULT_API_URL)
    parser.add_argument("--page-size", type=int, default=25)
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--input-json", help="Use a saved Meteora pool API payload instead of network.")
    parser.add_argument("--format", choices=["json", "markdown"], default="markdown")
    args = parser.parse_args()

    try:
        if args.input_json:
            review = build_review_from_payload(load_payload(args.input_json), args.pool_address)
        else:
            review = build_live_review(
                pool_address=args.pool_address,
                api_url=args.api_url,
                page_size=args.page_size,
                timeout=args.timeout,
            )
    except (ValueError, RuntimeError, json.JSONDecodeError) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "json":
        print(json.dumps(review, indent=2, sort_keys=True))
    else:
        print(as_markdown(review))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
