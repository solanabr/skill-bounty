#!/usr/bin/env python3
"""Generate a normalized Solana incident brief from JSON facts."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


REQUIRED_FIELDS = [
    "summary",
    "program_ids",
    "signatures",
    "funds_at_risk_usd",
    "active_exploit",
    "admin_or_upgrade_key_risk",
    "frontend_compromise",
    "suspected_vectors",
    "contacts",
]


def as_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "y"}
    return bool(value)


def classify(facts: dict[str, Any]) -> str:
    funds = float(facts.get("funds_at_risk_usd") or 0)
    active = as_bool(facts.get("active_exploit"))
    admin_risk = as_bool(facts.get("admin_or_upgrade_key_risk"))
    frontend = as_bool(facts.get("frontend_compromise"))
    confirmed_loss = float(facts.get("confirmed_loss_usd") or 0)

    if active or admin_risk or funds >= 1_000_000 or confirmed_loss >= 1_000_000:
        return "critical"
    if frontend or funds >= 100_000 or confirmed_loss >= 100_000:
        return "high"
    if funds > 0 or facts.get("signatures") or facts.get("suspected_vectors"):
        return "medium"
    return "low"


def listify(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item) for item in value if str(item).strip()]
    return [str(value)]


def build_brief(facts: dict[str, Any]) -> dict[str, Any]:
    severity = classify(facts)
    missing = [field for field in REQUIRED_FIELDS if field not in facts or facts[field] in (None, "", [])]
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()

    containment = [
        "Name one incident commander and one scribe.",
        "Freeze non-essential deploys, bot jobs, keeper jobs, and admin scripts.",
        "Preserve RPC responses, logs, explorer pages, screenshots, build hashes, and Git SHAs.",
        "List all available controls with signers, reversibility, user impact, and failure modes.",
        "Draft on-chain transactions only after human approval and simulation review.",
    ]

    if as_bool(facts.get("frontend_compromise")):
        containment.append("Disable or replace compromised frontend surfaces and publish wallet safety guidance.")
    if as_bool(facts.get("admin_or_upgrade_key_risk")):
        containment.append("Rotate or transfer compromised authorities only through verified multisig-approved instructions.")
    if as_bool(facts.get("active_exploit")):
        containment.append("Escalate to specialized security responders and exchange/infrastructure contacts immediately.")

    enrichment = facts.get("chain_enrichment") or facts.get("enrichment") or {}

    return {
        "generated_at_utc": now,
        "severity": severity,
        "status": facts.get("status", "investigating"),
        "summary": facts.get("summary", ""),
        "missing_fields": missing,
        "scope": {
            "program_ids": listify(facts.get("program_ids")),
            "token_mints": listify(facts.get("token_mints")),
            "accounts": listify(facts.get("accounts")),
            "signatures": listify(facts.get("signatures")),
        },
        "impact": {
            "funds_at_risk_usd": facts.get("funds_at_risk_usd"),
            "confirmed_loss_usd": facts.get("confirmed_loss_usd"),
            "user_impact": facts.get("user_impact", "unknown"),
        },
        "suspected_vectors": listify(facts.get("suspected_vectors")),
        "chain_enrichment": enrichment,
        "containment_checklist": containment,
        "escalation_packet": {
            "subject": f"[SEV-{severity.upper()}] Solana incident escalation: {facts.get('project', 'unknown project')}",
            "incident_commander": facts.get("incident_commander", "TBD"),
            "contacts": listify(facts.get("contacts")),
            "requested_help": facts.get("requested_help", "forensics, containment review, tracing, and monitoring"),
            "share_publicly": bool(facts.get("share_publicly", False)),
        },
        "public_update_draft": (
            f"We are investigating an issue affecting {facts.get('project', 'our Solana application')}. "
            "We are preserving evidence, assessing user impact, and coordinating containment. "
            "Users should wait for the next confirmed update before interacting with affected surfaces."
        ),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate a Solana incident response brief from JSON facts.")
    parser.add_argument("facts", type=Path, help="Path to incident facts JSON.")
    parser.add_argument("--enrichment", type=Path, help="Optional JSON output from rpc_enrich_incident.py.")
    parser.add_argument("--out", type=Path, help="Write the brief to this JSON file. Defaults to stdout.")
    args = parser.parse_args()

    facts = json.loads(args.facts.read_text(encoding="utf-8"))
    if args.enrichment:
        facts["chain_enrichment"] = json.loads(args.enrichment.read_text(encoding="utf-8"))
    brief = build_brief(facts)
    output = json.dumps(brief, indent=2, sort_keys=False)

    if args.out:
        args.out.write_text(output + "\n", encoding="utf-8")
    else:
        print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
