#!/usr/bin/env python3
"""Validate investors.json and grants.json against schemas (stdlib only)."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def validate_record(record: dict, required: list[str], name: str) -> list[str]:
    errors = []
    for field in required:
        if field not in record:
            errors.append(f"{name}: missing field '{field}'")
    return errors


INVESTOR_REQUIRED = [
    "name", "stage", "sector", "check_size", "location", "portfolio_themes",
    "preferred_business_model", "website", "investment_thesis", "solana_focus",
    "last_verified", "source_url",
]

GRANT_REQUIRED = [
    "name", "type", "category", "stage", "amount_range", "deadline", "url",
    "eligibility", "ecosystem_fit", "application_notes",
]


def main() -> int:
    errors = []
    inv_path = ROOT / "investors" / "investors.json"
    grant_path = ROOT / "grants" / "grants.json"

    investors = json.loads(inv_path.read_text(encoding="utf-8"))
    grants = json.loads(grant_path.read_text(encoding="utf-8"))

    if len(investors) < 100:
        errors.append(f"investors.json has {len(investors)} records, need 100+")

    if len(grants) < 100:
        errors.append(f"grants.json has {len(grants)} records, need 100+")

    for i, rec in enumerate(investors):
        errors.extend(validate_record(rec, INVESTOR_REQUIRED, f"investor[{i}]"))

    for i, rec in enumerate(grants):
        errors.extend(validate_record(rec, GRANT_REQUIRED, f"grant[{i}]"))

    if errors:
        for e in errors[:20]:
            print(f"ERROR: {e}", file=sys.stderr)
        if len(errors) > 20:
            print(f"... and {len(errors) - 20} more errors", file=sys.stderr)
        return 1

    print(f"OK: {len(investors)} investors, {len(grants)} grants validated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
