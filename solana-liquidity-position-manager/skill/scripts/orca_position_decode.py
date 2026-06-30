#!/usr/bin/env python3
"""Decode an Orca Whirlpools Position account from base64 account data.

Layout source: Orca Whirlpools program `Position` account. The decoder is
deliberately narrow: it validates the Anchor discriminator and 216-byte account
length, then extracts only fields present in the position account itself.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import json
import struct
import sys
from pathlib import Path
from typing import Any


POSITION_ACCOUNT_LEN = 216
POSITION_DISCRIMINATOR = hashlib.sha256(b"account:Position").digest()[:8]
BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def b58encode(raw: bytes) -> str:
    value = int.from_bytes(raw, "big")
    encoded = ""
    while value:
        value, remainder = divmod(value, 58)
        encoded = BASE58_ALPHABET[remainder] + encoded
    leading_zeroes = len(raw) - len(raw.lstrip(b"\0"))
    return "1" * leading_zeroes + (encoded or "")


def read_u128(data: bytes, offset: int) -> tuple[int, int]:
    return int.from_bytes(data[offset : offset + 16], "little"), offset + 16


def read_u64(data: bytes, offset: int) -> tuple[int, int]:
    return int.from_bytes(data[offset : offset + 8], "little"), offset + 8


def read_i32(data: bytes, offset: int) -> tuple[int, int]:
    return struct.unpack_from("<i", data, offset)[0], offset + 4


def read_pubkey(data: bytes, offset: int) -> tuple[str, int]:
    return b58encode(data[offset : offset + 32]), offset + 32


def decode_position(data: bytes) -> dict[str, Any]:
    if len(data) != POSITION_ACCOUNT_LEN:
        raise ValueError(f"expected {POSITION_ACCOUNT_LEN} bytes, got {len(data)}")
    if data[:8] != POSITION_DISCRIMINATOR:
        raise ValueError(
            "account discriminator does not match Orca Whirlpools Position "
            f"({POSITION_DISCRIMINATOR.hex()})"
        )

    offset = 8
    whirlpool, offset = read_pubkey(data, offset)
    position_mint, offset = read_pubkey(data, offset)
    liquidity, offset = read_u128(data, offset)
    tick_lower_index, offset = read_i32(data, offset)
    tick_upper_index, offset = read_i32(data, offset)
    fee_growth_checkpoint_a, offset = read_u128(data, offset)
    fee_owed_a, offset = read_u64(data, offset)
    fee_growth_checkpoint_b, offset = read_u128(data, offset)
    fee_owed_b, offset = read_u64(data, offset)

    reward_infos = []
    for index in range(3):
        growth_inside_checkpoint, offset = read_u128(data, offset)
        amount_owed, offset = read_u64(data, offset)
        reward_infos.append(
            {
                "index": index,
                "growth_inside_checkpoint": str(growth_inside_checkpoint),
                "amount_owed": str(amount_owed),
            }
        )

    return {
        "account_type": "orca_whirlpools_position",
        "data_length": len(data),
        "discriminator_hex": data[:8].hex(),
        "whirlpool": whirlpool,
        "position_mint": position_mint,
        "liquidity": str(liquidity),
        "tick_lower_index": tick_lower_index,
        "tick_upper_index": tick_upper_index,
        "fee_growth_checkpoint_a": str(fee_growth_checkpoint_a),
        "fee_owed_a": str(fee_owed_a),
        "fee_growth_checkpoint_b": str(fee_growth_checkpoint_b),
        "fee_owed_b": str(fee_owed_b),
        "reward_infos": reward_infos,
        "notes": [
            "Decoded from Orca Whirlpools Position account layout only.",
            "This does not compute current price, unclaimed rewards, or rebalance amounts.",
            "Use a fresh pool snapshot before producing an operations memo.",
        ],
    }


def extract_base64_from_json(path: Path) -> str:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict) and isinstance(data.get("data_base64"), str):
        return data["data_base64"]

    account = data
    if isinstance(data, dict) and "result" in data:
        account = data.get("result", {}).get("value")
    if isinstance(account, dict) and "value" in account and isinstance(account["value"], dict):
        account = account["value"]
    if isinstance(account, dict) and isinstance(account.get("data"), list) and account["data"]:
        return account["data"][0]
    if isinstance(account, dict) and isinstance(account.get("data"), str):
        return account["data"]

    raise ValueError("could not find base64 account data in JSON")


def load_account_data(input_json: str | None, base64_data: str | None) -> bytes:
    if bool(input_json) == bool(base64_data):
        raise ValueError("provide exactly one of --input-json or --base64")
    encoded = extract_base64_from_json(Path(input_json)) if input_json else base64_data
    assert encoded is not None
    return base64.b64decode(encoded, validate=True)


def as_summary(decoded: dict[str, Any]) -> str:
    return "\n".join(
        [
            "## Orca Position Account",
            f"- Whirlpool: {decoded['whirlpool']}",
            f"- Position mint: {decoded['position_mint']}",
            f"- Liquidity: {decoded['liquidity']}",
            f"- Tick range: {decoded['tick_lower_index']} to {decoded['tick_upper_index']}",
            f"- Fee owed A: {decoded['fee_owed_a']}",
            f"- Fee owed B: {decoded['fee_owed_b']}",
            "- Scope: account decode only; not a live rebalance recommendation.",
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Decode an Orca Whirlpools Position account.")
    parser.add_argument("--input-json", help="JSON fixture or Solana RPC account response.")
    parser.add_argument("--base64", help="Base64-encoded account data.")
    parser.add_argument("--format", choices=["json", "summary"], default="json")
    args = parser.parse_args()

    try:
        decoded = decode_position(load_account_data(args.input_json, args.base64))
    except (ValueError, json.JSONDecodeError, binascii.Error) as error:
        print(str(error), file=sys.stderr)
        return 1

    if args.format == "summary":
        print(as_summary(decoded))
    else:
        print(json.dumps(decoded, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
