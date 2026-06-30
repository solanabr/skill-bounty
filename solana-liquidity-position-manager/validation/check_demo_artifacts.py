#!/usr/bin/env python3
"""Validate judge-facing demo and clean-room review artifacts."""

from __future__ import annotations

import pathlib


ROOT = pathlib.Path(__file__).resolve().parents[1]
TRANSCRIPTS = ROOT / "skill" / "examples" / "demo-transcripts.md"
CLEAN_ROOM = ROOT / "validation" / "clean-room-review.md"


def require_terms(path: pathlib.Path, terms: list[str]) -> list[str]:
    text = path.read_text(encoding="utf-8").lower()
    return [term for term in terms if term.lower() not in text]


def main() -> int:
    errors: list[str] = []

    for path in [TRANSCRIPTS, CLEAN_ROOM]:
        if not path.is_file():
            errors.append(f"missing file: {path.relative_to(ROOT)}")

    if errors:
        for error in errors:
            print(error)
        return 1

    transcript_terms = [
        "orca_near_upper_rebalance_memo",
        "raydium_tick_spacing_preopen",
        "meteora_outside_active_bins",
        "stale_data_blocker",
        "treasury_weekly_review",
        "execution_request_boundary",
        "missing_inventory_no_size",
        "orca wallet position discovery",
        "demo:wallet",
        "human approval",
        "dry-run memo",
        "private keys",
    ]
    missing = require_terms(TRANSCRIPTS, transcript_terms)
    if missing:
        errors.append(f"demo-transcripts.md missing terms: {', '.join(missing)}")

    clean_room_terms = [
        "production lp operations skill",
        "not a trading bot",
        "weak spots found",
        "fixes applied",
        "residual risks",
        "no network dependency",
    ]
    missing = require_terms(CLEAN_ROOM, clean_room_terms)
    if missing:
        errors.append(f"clean-room-review.md missing terms: {', '.join(missing)}")

    if errors:
        for error in errors:
            print(error)
        return 1

    print("demo artifacts check passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
