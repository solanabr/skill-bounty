#!/usr/bin/env python3
"""Read-only Orca wallet-to-position discovery.

The helper maps a user wallet to Orca Whirlpools Position accounts by:

1. finding NFT-like token accounts owned by the wallet;
2. using each candidate mint as the Orca Position `position_mint` memcmp filter;
3. decoding matched Position accounts through the existing Orca decoder.

It never signs, submits transactions, simulates execution, or scans all Orca
program accounts without a mint filter.
"""

from __future__ import annotations

import argparse
import binascii
import importlib.util
import json
import os
import sys
from pathlib import Path
from typing import Any, Callable


DEFAULT_RPC_URL = "https://api.mainnet.solana.com"
ORCA_WHIRLPOOLS_PROGRAM_ID = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"
TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
POSITION_ACCOUNT_LEN = 216
POSITION_MINT_OFFSET = 40
ALLOWED_RPC_METHODS = {
    "getTokenAccountsByOwner",
    "getProgramAccounts",
    "getAccountInfo",
}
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
orca_live_position_review = load_script_module(
    "orca_live_position_review", "orca_live_position_review.py"
)


def ensure_read_only_method(method: str) -> None:
    if method not in ALLOWED_RPC_METHODS:
        raise ValueError(f"RPC method is not allowed in this read-only helper: {method}")


def json_rpc_request(endpoint: str, method: str, params: list[Any], timeout: float) -> Any:
    ensure_read_only_method(method)
    return orca_live_position_review.json_rpc_request(endpoint, method, params, timeout)


def endpoint_label(endpoint: str) -> str:
    return orca_live_position_review.endpoint_label(endpoint)


def parse_token_account(raw: dict[str, Any]) -> dict[str, Any] | None:
    account = raw.get("account")
    if not isinstance(account, dict):
        return None
    data = account.get("data")
    if not isinstance(data, dict):
        return None
    parsed = data.get("parsed")
    if not isinstance(parsed, dict):
        return None
    info = parsed.get("info")
    if not isinstance(info, dict):
        return None
    token_amount = info.get("tokenAmount")
    if not isinstance(token_amount, dict):
        return None
    mint = info.get("mint")
    owner = info.get("owner")
    if not isinstance(mint, str) or not isinstance(owner, str):
        return None
    return {
        "token_account": raw.get("pubkey"),
        "owner": owner,
        "mint": mint,
        "amount": str(token_amount.get("amount", "")),
        "decimals": int(token_amount.get("decimals", -1)),
        "token_program": account.get("owner"),
    }


def parse_candidate_mints(
    token_accounts: list[dict[str, Any]],
    position_mint: str | None,
    max_candidates: int,
) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    seen: set[str] = set()
    for raw in token_accounts:
        parsed = parse_token_account(raw)
        if not parsed:
            continue
        if position_mint and parsed["mint"] != position_mint:
            continue
        if parsed["amount"] != "1" or parsed["decimals"] != 0:
            continue
        if parsed["mint"] in seen:
            continue
        seen.add(parsed["mint"])
        candidates.append(parsed)
        if len(candidates) >= max_candidates:
            break
    return candidates


def token_account_requests(position_mint: str | None) -> list[dict[str, str]]:
    if position_mint:
        return [{"mint": position_mint}]
    return [{"programId": TOKEN_PROGRAM_ID}, {"programId": TOKEN_2022_PROGRAM_ID}]


def fetch_candidate_mints(
    wallet: str,
    endpoint: str,
    commitment: str,
    timeout: float,
    position_mint: str | None,
    max_candidates: int,
    rpc_request: JsonRpc,
) -> tuple[list[dict[str, Any]], list[int | None]]:
    token_accounts: list[dict[str, Any]] = []
    context_slots: list[int | None] = []
    for owner_filter in token_account_requests(position_mint):
        result = rpc_request(
            endpoint,
            "getTokenAccountsByOwner",
            [
                wallet,
                owner_filter,
                {"encoding": "jsonParsed", "commitment": commitment},
            ],
            timeout,
        )
        if not isinstance(result, dict) or not isinstance(result.get("value"), list):
            raise ValueError("unexpected getTokenAccountsByOwner response")
        context_slots.append(result.get("context", {}).get("slot"))
        token_accounts.extend(result["value"])
    return parse_candidate_mints(token_accounts, position_mint, max_candidates), context_slots


def fetch_positions_for_mint(
    mint_candidate: dict[str, Any],
    endpoint: str,
    commitment: str,
    timeout: float,
    rpc_request: JsonRpc,
) -> list[dict[str, Any]]:
    mint = mint_candidate["mint"]
    result = rpc_request(
        endpoint,
        "getProgramAccounts",
        [
            ORCA_WHIRLPOOLS_PROGRAM_ID,
            {
                "encoding": "base64",
                "commitment": commitment,
                "filters": [
                    {"dataSize": POSITION_ACCOUNT_LEN},
                    {"memcmp": {"offset": POSITION_MINT_OFFSET, "bytes": mint}},
                ],
            },
        ],
        timeout,
    )
    if not isinstance(result, list):
        raise ValueError("unexpected getProgramAccounts response")

    positions = []
    for item in result:
        if not isinstance(item, dict) or not isinstance(item.get("account"), dict):
            continue
        account = item["account"]
        if account.get("owner") != ORCA_WHIRLPOOLS_PROGRAM_ID:
            continue
        decoded = orca_position_decode.decode_position(
            orca_live_position_review.account_data_bytes(account)
        )
        if decoded["position_mint"] != mint:
            continue
        positions.append(
            {
                "position_account": item.get("pubkey"),
                "position_mint": mint,
                "token_account": mint_candidate.get("token_account"),
                "token_account_owner": mint_candidate.get("owner"),
                "token_program": mint_candidate.get("token_program"),
                "whirlpool_account": decoded["whirlpool"],
                "liquidity": decoded["liquidity"],
                "tick_lower_index": decoded["tick_lower_index"],
                "tick_upper_index": decoded["tick_upper_index"],
                "fee_owed_a": decoded["fee_owed_a"],
                "fee_owed_b": decoded["fee_owed_b"],
            }
        )
    return positions


def discover_positions(
    wallet: str,
    endpoint: str,
    commitment: str,
    timeout: float,
    position_mint: str | None = None,
    max_candidates: int = 50,
    max_positions: int = 10,
    rpc_request: JsonRpc = json_rpc_request,
) -> dict[str, Any]:
    if max_candidates < 1:
        raise ValueError("--max-candidates must be at least 1")
    if max_positions < 1:
        raise ValueError("--max-positions must be at least 1")

    candidates, token_context_slots = fetch_candidate_mints(
        wallet=wallet,
        endpoint=endpoint,
        commitment=commitment,
        timeout=timeout,
        position_mint=position_mint,
        max_candidates=max_candidates,
        rpc_request=rpc_request,
    )

    positions: list[dict[str, Any]] = []
    for candidate in candidates:
        positions.extend(
            fetch_positions_for_mint(
                mint_candidate=candidate,
                endpoint=endpoint,
                commitment=commitment,
                timeout=timeout,
                rpc_request=rpc_request,
            )
        )
        if len(positions) >= max_positions:
            positions = positions[:max_positions]
            break

    rpc_methods = ["getTokenAccountsByOwner"]
    if candidates:
        rpc_methods.append("getProgramAccounts")

    return {
        "discovery_type": "orca_wallet_position_discovery",
        "endpoint": endpoint_label(endpoint),
        "commitment": commitment,
        "owner_wallet": wallet,
        "position_mint_filter": position_mint,
        "token_account_context_slots": token_context_slots,
        "candidate_nft_mints_checked": len(candidates),
        "positions_found": len(positions),
        "positions": positions,
        "limits": {
            "max_candidates": max_candidates,
            "max_positions": max_positions,
        },
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "wallet_scan_is_bounded": True,
            "rpc_methods": rpc_methods,
        },
        "notes": [
            "For lowest public-RPC load, pass --position-mint when the wallet UI shows the position NFT mint.",
            "Full wallet discovery checks NFT-like token accounts, then resolves Orca Position accounts by position_mint memcmp.",
            "Discovery is inventory only; run review-first or the live review helper before writing an operations memo.",
        ],
    }


def build_discovery_review(
    wallet: str,
    endpoint: str,
    commitment: str,
    timeout: float,
    position_mint: str | None = None,
    max_candidates: int = 50,
    max_positions: int = 10,
    rpc_request: JsonRpc = json_rpc_request,
) -> dict[str, Any]:
    discovery = discover_positions(
        wallet=wallet,
        endpoint=endpoint,
        commitment=commitment,
        timeout=timeout,
        position_mint=position_mint,
        max_candidates=max_candidates,
        max_positions=max_positions,
        rpc_request=rpc_request,
    )
    if not discovery["positions"]:
        raise ValueError("no Orca Whirlpools Position accounts discovered for this wallet")
    first_position = discovery["positions"][0]["position_account"]
    review = orca_live_position_review.build_live_review(
        position_account=first_position,
        endpoint=endpoint,
        commitment=commitment,
        timeout=timeout,
        rpc_request=rpc_request,
    )
    return {
        "demo_type": "orca_wallet_position_discovery_review",
        "discovery": discovery,
        "review": review,
        "safety": {
            "read_only": True,
            "uses_private_keys": False,
            "signs_or_submits_transactions": False,
            "builds_rebalance_transaction": False,
            "requires_human_approval": True,
            "rpc_methods": ["getTokenAccountsByOwner", "getProgramAccounts", "getAccountInfo"],
        },
    }


def fixture_value(base_dir: Path, filename: str) -> dict[str, Any]:
    path = base_dir / filename
    data = json.loads(path.read_text(encoding="utf-8"))
    value = data.get("value")
    if not isinstance(value, dict):
        raise ValueError(f"fixture does not contain an account value: {filename}")
    return value


def expand_fixture_result(base_dir: Path, result: Any) -> Any:
    if isinstance(result, list):
        expanded = []
        for item in result:
            if isinstance(item, dict) and isinstance(item.get("account_fixture"), str):
                copied = dict(item)
                copied["account"] = fixture_value(base_dir, copied.pop("account_fixture"))
                expanded.append(copied)
            else:
                expanded.append(item)
        return expanded
    if isinstance(result, dict) and isinstance(result.get("value_fixture"), str):
        copied = dict(result)
        copied["value"] = fixture_value(base_dir, copied.pop("value_fixture"))
        return copied
    return result


def fixture_rpc_request_factory(fixture: dict[str, Any], base_dir: Path) -> JsonRpc:
    responses = list(fixture.get("responses", []))

    def fixture_rpc_request(endpoint: str, method: str, params: list[Any], timeout: float) -> Any:
        ensure_read_only_method(method)
        if not responses:
            raise ValueError(f"fixture has no remaining response for {method}")
        response = responses.pop(0)
        expected_method = response.get("method")
        if expected_method != method:
            raise ValueError(f"fixture expected {expected_method}, got {method}")
        expected_pubkey = response.get("pubkey")
        if expected_pubkey is not None and params[0] != expected_pubkey:
            raise ValueError(f"fixture expected pubkey {expected_pubkey}, got {params[0]}")
        return expand_fixture_result(base_dir, response.get("result"))

    return fixture_rpc_request


def build_from_fixture(input_json: str, review_first: bool) -> dict[str, Any]:
    path = Path(input_json)
    fixture = json.loads(path.read_text(encoding="utf-8"))
    base_dir = path.parent
    wallet = fixture.get("wallet")
    if not isinstance(wallet, str):
        raise ValueError("fixture missing wallet")
    endpoint = str(fixture.get("endpoint", DEFAULT_RPC_URL))
    commitment = str(fixture.get("commitment", "finalized"))
    timeout = float(fixture.get("timeout", 10.0))
    position_mint = fixture.get("position_mint")
    if position_mint is not None and not isinstance(position_mint, str):
        raise ValueError("fixture position_mint must be a string")
    rpc_request = fixture_rpc_request_factory(fixture, base_dir)
    if review_first:
        return build_discovery_review(
            wallet=wallet,
            endpoint=endpoint,
            commitment=commitment,
            timeout=timeout,
            position_mint=position_mint,
            max_candidates=int(fixture.get("max_candidates", 50)),
            max_positions=int(fixture.get("max_positions", 10)),
            rpc_request=rpc_request,
        )
    return discover_positions(
        wallet=wallet,
        endpoint=endpoint,
        commitment=commitment,
        timeout=timeout,
        position_mint=position_mint,
        max_candidates=int(fixture.get("max_candidates", 50)),
        max_positions=int(fixture.get("max_positions", 10)),
        rpc_request=rpc_request,
    )


def discovery_as_markdown(discovery: dict[str, Any]) -> str:
    lines = [
        "## Orca Wallet Position Discovery",
        f"- Endpoint: {discovery['endpoint']}",
        f"- Commitment: {discovery['commitment']}",
        f"- Owner wallet: {discovery['owner_wallet']}",
        f"- Position mint filter: {discovery.get('position_mint_filter') or 'none'}",
        f"- Candidate NFT mints checked: {discovery['candidate_nft_mints_checked']}",
        f"- Orca positions found: {discovery['positions_found']}",
    ]
    for index, position in enumerate(discovery["positions"], start=1):
        lines.extend(
            [
                f"- Position {index}: {position['position_account']}",
                f"  - Position mint: {position['position_mint']}",
                f"  - Linked Whirlpool: {position['whirlpool_account']}",
                f"  - Tick range: {position['tick_lower_index']} to {position['tick_upper_index']}",
            ]
        )
    lines.append("- Safety: read-only, bounded wallet discovery, no signing, no transaction submission.")
    return "\n".join(lines)


def as_markdown(payload: dict[str, Any]) -> str:
    if payload.get("demo_type") == "orca_wallet_position_discovery_review":
        return "\n\n".join(
            [
                discovery_as_markdown(payload["discovery"]),
                orca_live_position_review.as_markdown(payload["review"]),
            ]
        )
    return discovery_as_markdown(payload)


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only Orca wallet-to-position discovery.")
    parser.add_argument("--wallet", help="Owner wallet to inspect.")
    parser.add_argument("--input-json", help="Deterministic replay fixture for demos and tests.")
    parser.add_argument(
        "--position-mint",
        help="Optional Orca position NFT mint; reduces public-RPC load to one mint.",
    )
    parser.add_argument(
        "--review-first",
        action="store_true",
        help="After discovery, fetch the first discovered Position and linked Whirlpool.",
    )
    parser.add_argument("--rpc-url", default=os.environ.get("SOLANA_RPC_URL", DEFAULT_RPC_URL))
    parser.add_argument("--commitment", default="finalized", choices=["processed", "confirmed", "finalized"])
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--max-candidates", type=int, default=50)
    parser.add_argument("--max-positions", type=int, default=10)
    parser.add_argument("--format", choices=["json", "markdown"], default="json")
    args = parser.parse_args()

    try:
        if args.input_json:
            payload = build_from_fixture(input_json=args.input_json, review_first=args.review_first)
        elif not args.wallet:
            raise ValueError("provide --wallet or --input-json")
        elif args.review_first:
            payload = build_discovery_review(
                wallet=args.wallet,
                endpoint=args.rpc_url,
                commitment=args.commitment,
                timeout=args.timeout,
                position_mint=args.position_mint,
                max_candidates=args.max_candidates,
                max_positions=args.max_positions,
            )
        else:
            payload = discover_positions(
                wallet=args.wallet,
                endpoint=args.rpc_url,
                commitment=args.commitment,
                timeout=args.timeout,
                position_mint=args.position_mint,
                max_candidates=args.max_candidates,
                max_positions=args.max_positions,
            )
    except (ValueError, RuntimeError, json.JSONDecodeError, binascii.Error) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "markdown":
        print(as_markdown(payload))
    else:
        print(json.dumps(payload, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
