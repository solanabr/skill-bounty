#!/usr/bin/env python3
"""Verify Solana wallet and transaction evidence from RPC.

This script intentionally avoids SDK dependencies so an agent can run it in
minimal environments. It prints JSON that can be attached to payment reports.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.request
from typing import Any


DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com"
LAMPORTS_PER_SOL = 1_000_000_000


def rpc_call(rpc_url: str, method: str, params: list[Any]) -> Any:
    payload = json.dumps(
        {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    ).encode("utf-8")
    request = urllib.request.Request(
        rpc_url,
        data=payload,
        headers={"content-type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = json.loads(response.read().decode("utf-8"))
    if "error" in body:
        raise RuntimeError(f"{method} failed: {body['error']}")
    return body.get("result")


def get_sol_balance(rpc_url: str, wallet: str) -> dict[str, Any]:
    result = rpc_call(rpc_url, "getBalance", [wallet, {"commitment": "confirmed"}])
    lamports = int(result.get("value", 0))
    return {
        "wallet": wallet,
        "lamports": lamports,
        "sol": lamports / LAMPORTS_PER_SOL,
        "context": result.get("context", {}),
    }


def get_token_accounts(rpc_url: str, wallet: str, mint: str | None = None) -> list[dict[str, Any]]:
    filters: dict[str, Any] = {"programId": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"}
    config = {"encoding": "jsonParsed", "commitment": "confirmed"}
    result = rpc_call(rpc_url, "getTokenAccountsByOwner", [wallet, filters, config])
    accounts = []
    for item in result.get("value", []):
        parsed = (
            item.get("account", {})
            .get("data", {})
            .get("parsed", {})
            .get("info", {})
        )
        token_amount = parsed.get("tokenAmount", {})
        account_mint = parsed.get("mint", "")
        if mint and account_mint != mint:
            continue
        accounts.append(
            {
                "account": item.get("pubkey", ""),
                "mint": account_mint,
                "owner": parsed.get("owner", ""),
                "amount": token_amount.get("amount", "0"),
                "decimals": token_amount.get("decimals"),
                "ui_amount": token_amount.get("uiAmount"),
                "ui_amount_string": token_amount.get("uiAmountString"),
            }
        )
    return accounts


def get_signature_status(rpc_url: str, signature: str) -> dict[str, Any]:
    status = rpc_call(
        rpc_url,
        "getSignatureStatuses",
        [[signature], {"searchTransactionHistory": True}],
    )
    tx = rpc_call(
        rpc_url,
        "getTransaction",
        [signature, {"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}],
    )
    value = (status.get("value") or [None])[0]
    return {
        "signature": signature,
        "status": value,
        "transaction": tx,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify Solana treasury evidence")
    parser.add_argument("--wallet", help="Solana wallet address to inspect")
    parser.add_argument("--signature", help="Transaction signature to verify")
    parser.add_argument("--mint", help="Optional SPL token mint filter")
    parser.add_argument("--include-tokens", action="store_true")
    parser.add_argument("--rpc-url", default=DEFAULT_RPC_URL)
    args = parser.parse_args()

    if not args.wallet and not args.signature:
        parser.error("--wallet or --signature is required")

    report: dict[str, Any] = {
        "checked_at_unix": time.time(),
        "rpc_url": args.rpc_url,
        "wallet": args.wallet,
        "signature": args.signature,
        "mint_filter": args.mint,
        "evidence": {},
    }

    try:
        if args.wallet:
            report["evidence"]["sol_balance"] = get_sol_balance(args.rpc_url, args.wallet)
            if args.include_tokens:
                report["evidence"]["token_accounts"] = get_token_accounts(
                    args.rpc_url, args.wallet, args.mint
                )
        if args.signature:
            report["evidence"]["signature_status"] = get_signature_status(
                args.rpc_url, args.signature
            )
        print(json.dumps(report, indent=2, sort_keys=True))
        return 0
    except Exception as exc:
        report["error"] = str(exc)
        print(json.dumps(report, indent=2, sort_keys=True), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

