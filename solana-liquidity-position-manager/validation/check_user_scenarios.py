#!/usr/bin/env python3
"""Validate user scenario map and recorded agent outputs."""

from __future__ import annotations

import pathlib


ROOT = pathlib.Path(__file__).resolve().parents[1]


CHECKS = {
    "USER_SCENARIOS.md": [
        "first run",
        "public rpc",
        "solana_rpc_url",
        "rpc_snapshot.py",
        "orca_live_position_review.py",
        "orca_wallet_position_discovery.py",
        "orca_position_decode.py",
        "orca_real_account_proof.py",
        "account addresses",
        "orca near upper",
        "raydium pre-open",
        "meteora out of bins",
        "treasury weekly review",
        "stale data",
        "execution request",
        "recorded output",
    ],
    "skill/references/user-scenario-map.md": [
        "route by user intent",
        "read-only-rpc-intake.md",
        "input-schema.md",
        "rebalance-rubric.md",
        "human approval",
        "do not sign",
        "solana_rpc_url",
        "orca_real_account_proof.py",
        "orca_live_position_review.py",
        "orca_wallet_position_discovery.py",
        "missing data",
    ],
    "skill/examples/agent-run-outputs.md": [
        "isolated scenario runs",
        "one isolated run",
        "scenario 1",
        "scenario 2",
        "scenario 2b",
        "scenario 2c",
        "scenario 3",
        "scenario 4",
        "scenario 5",
        "scenario 6",
        "scenario 7",
        "scenario 8",
        "recorded agent output",
        "getslot",
        "getmultipleaccounts",
        "rpc_snapshot.py",
        "orca_live_position_review.py",
        "orca_wallet_position_discovery.py",
        "live orca position review",
        "wallet position discovery",
        "position links to whirlpool",
        "monitoring urgency",
        "tick spacing",
        "active bin",
        "stale",
        "do not sign",
        "human approval",
    ],
}


def missing_terms(path: pathlib.Path, terms: list[str]) -> list[str]:
    text = path.read_text(encoding="utf-8").lower()
    return [term for term in terms if term.lower() not in text]


def main() -> int:
    errors: list[str] = []
    for relative_path, terms in CHECKS.items():
        path = ROOT / relative_path
        if not path.is_file():
            errors.append(f"missing file: {relative_path}")
            continue
        missing = missing_terms(path, terms)
        if missing:
            errors.append(f"{relative_path} missing terms: {', '.join(missing)}")

    if errors:
        for error in errors:
            print(error)
        return 1

    print("user scenarios check passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
