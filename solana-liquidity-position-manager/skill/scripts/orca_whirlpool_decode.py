#!/usr/bin/env python3
"""Decode core fields from an Orca Whirlpools Whirlpool account.

The decoder is intentionally narrow. It validates the Anchor discriminator and
653-byte Whirlpool account length, then extracts the core pool fields needed for
read-only LP operations memos.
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


WHIRLPOOL_ACCOUNT_LEN = 653
WHIRLPOOL_REWARD_INFO_TOTAL_LEN = 384
WHIRLPOOL_DISCRIMINATOR = hashlib.sha256(b"account:Whirlpool").digest()[:8]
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


def read_u16(data: bytes, offset: int) -> tuple[int, int]:
    return int.from_bytes(data[offset : offset + 2], "little"), offset + 2


def read_i32(data: bytes, offset: int) -> tuple[int, int]:
    return struct.unpack_from("<i", data, offset)[0], offset + 4


def read_pubkey(data: bytes, offset: int) -> tuple[str, int]:
    return b58encode(data[offset : offset + 32]), offset + 32


def decode_whirlpool(data: bytes) -> dict[str, Any]:
    if len(data) != WHIRLPOOL_ACCOUNT_LEN:
        raise ValueError(f"expected {WHIRLPOOL_ACCOUNT_LEN} bytes, got {len(data)}")
    if data[:8] != WHIRLPOOL_DISCRIMINATOR:
        raise ValueError(
            "account discriminator does not match Orca Whirlpools Whirlpool "
            f"({WHIRLPOOL_DISCRIMINATOR.hex()})"
        )

    offset = 8
    whirlpools_config, offset = read_pubkey(data, offset)
    whirlpool_bump = data[offset]
    offset += 1
    tick_spacing, offset = read_u16(data, offset)
    fee_tier_index_seed, offset = read_u16(data, offset)
    fee_rate, offset = read_u16(data, offset)
    protocol_fee_rate, offset = read_u16(data, offset)
    liquidity, offset = read_u128(data, offset)
    sqrt_price, offset = read_u128(data, offset)
    tick_current_index, offset = read_i32(data, offset)
    protocol_fee_owed_a, offset = read_u64(data, offset)
    protocol_fee_owed_b, offset = read_u64(data, offset)
    token_mint_a, offset = read_pubkey(data, offset)
    token_vault_a, offset = read_pubkey(data, offset)
    fee_growth_global_a, offset = read_u128(data, offset)
    token_mint_b, offset = read_pubkey(data, offset)
    token_vault_b, offset = read_pubkey(data, offset)
    fee_growth_global_b, offset = read_u128(data, offset)
    reward_last_updated_timestamp, offset = read_u64(data, offset)
    reward_infos_data_length = len(data) - offset

    return {
        "account_type": "orca_whirlpools_whirlpool",
        "data_length": len(data),
        "discriminator_hex": data[:8].hex(),
        "whirlpools_config": whirlpools_config,
        "whirlpool_bump": whirlpool_bump,
        "tick_spacing": tick_spacing,
        "fee_tier_index_seed": fee_tier_index_seed,
        "fee_rate": fee_rate,
        "protocol_fee_rate": protocol_fee_rate,
        "liquidity": str(liquidity),
        "sqrt_price": str(sqrt_price),
        "tick_current_index": tick_current_index,
        "protocol_fee_owed_a": str(protocol_fee_owed_a),
        "protocol_fee_owed_b": str(protocol_fee_owed_b),
        "token_mint_a": token_mint_a,
        "token_vault_a": token_vault_a,
        "fee_growth_global_a": str(fee_growth_global_a),
        "token_mint_b": token_mint_b,
        "token_vault_b": token_vault_b,
        "fee_growth_global_b": str(fee_growth_global_b),
        "reward_last_updated_timestamp": reward_last_updated_timestamp,
        "reward_infos_data_length": reward_infos_data_length,
        "notes": [
            "Decoded from Orca Whirlpools Whirlpool account layout only.",
            "Reward info records are length-checked but not expanded by this helper.",
            "This is read-only analysis support, not transaction execution.",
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
            "## Orca Whirlpool Account",
            f"- Tick current index: {decoded['tick_current_index']}",
            f"- Tick spacing: {decoded['tick_spacing']}",
            f"- Fee rate: {decoded['fee_rate']}",
            f"- Liquidity: {decoded['liquidity']}",
            f"- Token mint A: {decoded['token_mint_a']}",
            f"- Token mint B: {decoded['token_mint_b']}",
            "- Scope: pool account decode only; not a live rebalance recommendation.",
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Decode an Orca Whirlpools Whirlpool account.")
    parser.add_argument("--input-json", help="JSON fixture or Solana RPC account response.")
    parser.add_argument("--base64", help="Base64-encoded account data.")
    parser.add_argument("--format", choices=["json", "summary"], default="json")
    args = parser.parse_args()

    try:
        decoded = decode_whirlpool(load_account_data(args.input_json, args.base64))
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
