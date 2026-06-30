#!/usr/bin/env python3
"""Replay offline Orca live-review cases through the live review orchestration path."""

from __future__ import annotations

import base64
import copy
import importlib.util
import json
import pathlib
from typing import Any


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_live_position_review.py"
CASES = ROOT / "validation" / "orca-live-review-replay-cases.json"
POSITION_ACCOUNT = "115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea"
WHIRLPOOL_ACCOUNT = "Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A"

spec = importlib.util.spec_from_file_location("orca_live_position_review", SCRIPT)
assert spec and spec.loader
orca_live_position_review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_live_position_review)


def fixture_value(relative_path: str) -> dict[str, Any]:
    data = json.loads((ROOT / relative_path).read_text(encoding="utf-8"))
    return copy.deepcopy(data["value"])


def mutate_wrong_discriminator(value: dict[str, Any]) -> dict[str, Any]:
    mutated = copy.deepcopy(value)
    encoded = mutated["data"][0]
    raw = bytearray(base64.b64decode(encoded, validate=True))
    raw[0] ^= 1
    mutated["data"][0] = base64.b64encode(bytes(raw)).decode("ascii")
    return mutated


def value_for(case: dict[str, Any], prefix: str) -> dict[str, Any] | None:
    explicit_key = f"{prefix}_value"
    if explicit_key in case:
        return case[explicit_key]

    fixture_key = f"{prefix}_fixture"
    if fixture_key not in case:
        return None

    value = fixture_value(case[fixture_key])
    if case.get(f"{prefix}_mutation") == "wrong_discriminator":
        value = mutate_wrong_discriminator(value)
    owner_key = f"{prefix}_owner"
    if owner_key in case and value is not None:
        value["owner"] = case[owner_key]
    return value


def build_fake_rpc(case: dict[str, Any]):
    position_value = value_for(case, "position")
    whirlpool_value = value_for(case, "whirlpool")
    calls: list[str] = []

    def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
        if method != "getAccountInfo":
            raise AssertionError(f"unexpected RPC method: {method}")
        calls.append(method)
        pubkey = params[0]
        if pubkey == POSITION_ACCOUNT:
            return {"context": {"slot": 1}, "value": position_value}
        if pubkey == WHIRLPOOL_ACCOUNT:
            return {"context": {"slot": 2}, "value": whirlpool_value}
        raise AssertionError(f"unexpected account fetch: {pubkey}")

    return fake_rpc, calls


def run_case(case: dict[str, Any]) -> None:
    endpoint = case.get("endpoint", "https://rpc.example")
    fake_rpc, calls = build_fake_rpc(case)
    try:
        review = orca_live_position_review.build_live_review(
            position_account=POSITION_ACCOUNT,
            endpoint=endpoint,
            commitment="finalized",
            timeout=2.0,
            rpc_request=fake_rpc,
        )
    except Exception as error:
        expected_error = case.get("expect_error")
        if not expected_error:
            raise AssertionError(f"{case['id']} unexpectedly failed: {error}") from error
        if expected_error.lower() not in str(error).lower():
            raise AssertionError(
                f"{case['id']} expected error containing {expected_error!r}, got {error!r}"
            ) from error
        return

    if case.get("expect_error"):
        raise AssertionError(f"{case['id']} expected failure but passed")
    if calls != ["getAccountInfo", "getAccountInfo"]:
        raise AssertionError(f"{case['id']} used unexpected RPC calls: {calls}")
    if review["safety"]["signs_or_submits_transactions"]:
        raise AssertionError(f"{case['id']} violated read-only safety")
    for key, expected in case.get("expect", {}).items():
        if review.get(key) != expected:
            raise AssertionError(f"{case['id']} expected {key}={expected!r}, got {review.get(key)!r}")


def main() -> int:
    cases = json.loads(CASES.read_text(encoding="utf-8"))
    for case in cases:
        run_case(case)
    print(f"orca live replay passed: {len(cases)} cases")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
