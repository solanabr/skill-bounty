#!/usr/bin/env python3
"""Small read-only Solana JSON-RPC snapshot helper.

The helper intentionally supports only narrow read calls. It never signs,
submits transactions, scans broad wallets, or prints full API-key URLs.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable


DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com"
JsonRpc = Callable[[str, str, list[Any], float], Any]


def split_values(values: list[str] | None) -> list[str]:
    result: list[str] = []
    for value in values or []:
        result.extend(item.strip() for item in value.split(",") if item.strip())
    return result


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
        {"jsonrpc": "2.0", "id": f"solana-lp-{method}", "method": method, "params": params}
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


def account_data_length(account: dict[str, Any]) -> int | None:
    raw_data = account.get("data")
    if isinstance(raw_data, list) and raw_data:
        try:
            return len(base64.b64decode(raw_data[0], validate=True))
        except Exception:
            return None
    if isinstance(raw_data, str):
        try:
            return len(base64.b64decode(raw_data, validate=True))
        except Exception:
            return None
    return None


def summarize_account(pubkey: str, account: dict[str, Any] | None, context_slot: int | None) -> dict[str, Any]:
    if account is None:
        return {"pubkey": pubkey, "exists": False, "context_slot": context_slot}
    return {
        "pubkey": pubkey,
        "exists": True,
        "context_slot": context_slot,
        "owner": account.get("owner"),
        "lamports": account.get("lamports"),
        "executable": account.get("executable"),
        "rent_epoch": account.get("rentEpoch"),
        "data_length": account_data_length(account),
    }


def fetch_snapshot(
    endpoint: str,
    accounts: list[str],
    token_accounts: list[str],
    commitment: str,
    timeout: float,
    rpc_request: JsonRpc = json_rpc_request,
) -> dict[str, Any]:
    slot = rpc_request(endpoint, "getSlot", [{"commitment": commitment}], timeout)
    snapshot: dict[str, Any] = {
        "endpoint": endpoint_label(endpoint),
        "commitment": commitment,
        "slot": slot,
        "accounts": [],
        "token_balances": [],
        "safety": {
            "read_only": True,
            "redacted_endpoint": True,
            "signs_or_submits_transactions": False,
        },
    }

    if accounts:
        result = rpc_request(
            endpoint,
            "getMultipleAccounts",
            [accounts, {"commitment": commitment, "encoding": "base64"}],
            timeout,
        )
        context_slot = result.get("context", {}).get("slot")
        values = result.get("value", [])
        snapshot["accounts"] = [
            summarize_account(pubkey, account, context_slot)
            for pubkey, account in zip(accounts, values)
        ]

    for token_account in token_accounts:
        result = rpc_request(
            endpoint,
            "getTokenAccountBalance",
            [token_account, {"commitment": commitment}],
            timeout,
        )
        value = result.get("value", {})
        snapshot["token_balances"].append(
            {
                "pubkey": token_account,
                "context_slot": result.get("context", {}).get("slot"),
                "amount": value.get("amount"),
                "decimals": value.get("decimals"),
                "ui_amount_string": value.get("uiAmountString"),
            }
        )

    return snapshot


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch a narrow read-only Solana RPC snapshot.")
    parser.add_argument("--rpc-url", default=os.environ.get("SOLANA_RPC_URL", DEFAULT_RPC_URL))
    parser.add_argument("--account", action="append", help="Known account address. Can be repeated or comma-separated.")
    parser.add_argument(
        "--token-account",
        action="append",
        help="Known SPL token account address. Can be repeated or comma-separated.",
    )
    parser.add_argument("--commitment", default="finalized", choices=["processed", "confirmed", "finalized"])
    parser.add_argument("--timeout", type=float, default=10.0)
    args = parser.parse_args()

    try:
        snapshot = fetch_snapshot(
            endpoint=args.rpc_url,
            accounts=split_values(args.account),
            token_accounts=split_values(args.token_account),
            commitment=args.commitment,
            timeout=args.timeout,
        )
    except RuntimeError as error:
        print(str(error), file=sys.stderr)
        return 1

    print(json.dumps(snapshot, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
