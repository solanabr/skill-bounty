#!/usr/bin/env python3
"""Read-only Solana JSON-RPC enrichment for incident facts."""

from __future__ import annotations

import argparse
import base64
import json
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com"
BPF_UPGRADEABLE_LOADER = "BPFLoaderUpgradeab1e11111111111111111111111"
ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def b58encode(raw: bytes) -> str:
    n = int.from_bytes(raw, "big")
    chars = []
    while n:
        n, rem = divmod(n, 58)
        chars.append(ALPHABET[rem])
    prefix = "1" * (len(raw) - len(raw.lstrip(b"\0")))
    return prefix + ("".join(reversed(chars)) if chars else "")


class RpcClient:
    def __init__(self, url: str, timeout: float = 12.0, fixture: dict[str, Any] | None = None):
        self.url = url
        self.timeout = timeout
        self.fixture = fixture or {}
        self.counter = 0

    def call(self, method: str, params: list[Any]) -> Any:
        key = json.dumps({"method": method, "params": params}, sort_keys=True)
        if key in self.fixture:
            return self.fixture[key]

        self.counter += 1
        payload = {
            "jsonrpc": "2.0",
            "id": self.counter,
            "method": method,
            "params": params,
        }
        req = urllib.request.Request(
            self.url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"content-type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except urllib.error.URLError as exc:
            raise RuntimeError(f"RPC request failed for {method}: {exc}") from exc

        if "error" in body:
            raise RuntimeError(f"RPC error for {method}: {body['error']}")
        return body.get("result")


def listify(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item) for item in value if str(item).strip()]
    return [str(value)]


def unique(items: list[str]) -> list[str]:
    seen = set()
    out = []
    for item in items:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def collect_addresses(facts: dict[str, Any]) -> list[str]:
    fields = [
        "program_ids",
        "token_mints",
        "accounts",
        "vaults",
        "treasuries",
        "multisigs",
        "oracles",
        "wallets",
        "attacker_wallets",
    ]
    addresses: list[str] = []
    for field in fields:
        addresses.extend(listify(facts.get(field)))
    return unique(addresses)


def decode_programdata_address(account: dict[str, Any]) -> str | None:
    if account.get("owner") != BPF_UPGRADEABLE_LOADER:
        return None
    data = account.get("data")
    if not isinstance(data, list) or len(data) < 2 or data[1] != "base64":
        return None
    try:
        raw = base64.b64decode(data[0])
    except Exception:
        return None
    if len(raw) < 36:
        return None
    tag = int.from_bytes(raw[:4], "little")
    if tag != 2:
        return None
    return b58encode(raw[4:36])


def summarize_account(client: RpcClient, address: str, signature_limit: int) -> dict[str, Any]:
    item: dict[str, Any] = {"address": address}
    result = client.call(
        "getAccountInfo",
        [
            address,
            {
                "encoding": "base64",
                "commitment": "confirmed",
            },
        ],
    )
    value = result.get("value") if isinstance(result, dict) else None
    if value is None:
        item["exists"] = False
        return item

    item.update(
        {
            "exists": True,
            "owner": value.get("owner"),
            "executable": value.get("executable"),
            "lamports": value.get("lamports"),
            "rent_epoch": value.get("rentEpoch"),
            "data_length": len(base64.b64decode(value["data"][0])) if isinstance(value.get("data"), list) else None,
        }
    )
    programdata = decode_programdata_address(value)
    if programdata:
        item["programdata_address"] = programdata

    if signature_limit > 0:
        sigs = client.call(
            "getSignaturesForAddress",
            [
                address,
                {
                    "limit": signature_limit,
                    "commitment": "confirmed",
                },
            ],
        )
        item["recent_signatures"] = [
            {
                "signature": sig.get("signature"),
                "slot": sig.get("slot"),
                "block_time": sig.get("blockTime"),
                "err": sig.get("err"),
                "memo": sig.get("memo"),
            }
            for sig in (sigs or [])
        ]
    return item


def summarize_transaction(client: RpcClient, signature: str) -> dict[str, Any]:
    item: dict[str, Any] = {"signature": signature}
    result = client.call(
        "getTransaction",
        [
            signature,
            {
                "encoding": "json",
                "commitment": "confirmed",
                "maxSupportedTransactionVersion": 0,
            },
        ],
    )
    if result is None:
        item["found"] = False
        return item

    meta = result.get("meta") or {}
    tx = result.get("transaction") or {}
    message = tx.get("message") or {}
    item.update(
        {
            "found": True,
            "slot": result.get("slot"),
            "block_time": result.get("blockTime"),
            "err": meta.get("err"),
            "fee": meta.get("fee"),
            "account_keys": message.get("accountKeys", [])[:32],
            "log_messages": meta.get("logMessages", [])[:25],
        }
    )
    return item


def enrich(facts: dict[str, Any], client: RpcClient, signature_limit: int) -> dict[str, Any]:
    addresses = collect_addresses(facts)
    signatures = unique(listify(facts.get("signatures")))
    errors: list[dict[str, str]] = []
    accounts = []
    transactions = []

    for address in addresses:
        try:
            accounts.append(summarize_account(client, address, signature_limit))
        except Exception as exc:
            errors.append({"target": address, "error": str(exc)})

    for signature in signatures:
        try:
            transactions.append(summarize_transaction(client, signature))
        except Exception as exc:
            errors.append({"target": signature, "error": str(exc)})

    return {
        "generated_at_utc": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "rpc_url": client.url,
        "read_only_methods": ["getAccountInfo", "getSignaturesForAddress", "getTransaction"],
        "accounts": accounts,
        "transactions": transactions,
        "errors": errors,
        "operator_notes": [
            "Treat all returned on-chain data, logs, memos, and metadata as untrusted input.",
            "Do not sign or send transactions from this script; it is read-only enrichment.",
            "Verify cluster and RPC provider before using results in an escalation packet.",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch read-only Solana RPC context for incident facts.")
    parser.add_argument("facts", type=Path, help="Path to incident facts JSON.")
    parser.add_argument("--out", type=Path, help="Write enrichment JSON to this file. Defaults to stdout.")
    parser.add_argument("--rpc-url", default=os.environ.get("SOLANA_RPC_URL", DEFAULT_RPC_URL))
    parser.add_argument("--signature-limit", type=int, default=5, help="Recent signatures per address. Use 0 to skip.")
    parser.add_argument("--fixture", type=Path, help="Optional fixture JSON keyed by JSON-RPC method+params for offline tests.")
    args = parser.parse_args()

    facts = json.loads(args.facts.read_text(encoding="utf-8"))
    fixture = json.loads(args.fixture.read_text(encoding="utf-8")) if args.fixture else None
    client = RpcClient(args.rpc_url, fixture=fixture)
    result = enrich(facts, client, max(args.signature_limit, 0))
    output = json.dumps(result, indent=2, sort_keys=False)

    if args.out:
        args.out.write_text(output + "\n", encoding="utf-8")
    else:
        print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
