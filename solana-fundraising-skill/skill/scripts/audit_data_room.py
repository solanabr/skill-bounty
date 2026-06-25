#!/usr/bin/env python3
"""Data room checklist audit engine."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_profile

CHECKLISTS = {
    "fundraising": [
        "pitch_deck", "financial_model", "cap_table", "fundraising_ask", "use_of_funds",
        "investor_faq", "milestones_12mo", "competitive_landscape",
    ],
    "investor_data_room": [
        "company_overview", "product_demo", "metrics_dashboard", "team_bios",
        "roadmap", "technical_architecture", "customer_references",
    ],
    "security": [
        "audit_report", "threat_model", "incident_response", "multisig_policy",
        "key_management", "bug_bounty",
    ],
    "legal": [
        "incorporation_docs", "founder_agreements", "ip_assignment", "token_legal_memo",
        "terms_of_service", "privacy_policy",
    ],
    "financial": [
        "bank_statements", "treasury_report", "burn_analysis", "revenue_breakdown",
        "vendor_contracts",
    ],
}


def classify(item: str, provided: set[str]) -> str:
    if item in provided:
        return "PASS"
    critical = {
        "pitch_deck", "cap_table", "incorporation_docs", "product_demo",
        "audit_report", "treasury_report", "fundraising_ask",
    }
    return "CRITICAL" if item in critical else "WARNING"


def audit(profile: dict) -> dict:
    provided = set(profile.get("data_room", {}).get("documents", []))
    results = {}
    missing_critical = []
    missing_all = []

    for category, items in CHECKLISTS.items():
        cat_results = []
        for item in items:
            status = classify(item, provided)
            cat_results.append({"item": item, "status": status})
            if status != "PASS":
                missing_all.append(f"{category}/{item}")
                if status == "CRITICAL":
                    missing_critical.append(f"{category}/{item}")
        results[category] = cat_results

    return {
        "documents_provided": sorted(provided),
        "checklists": results,
        "missing_documents": missing_all,
        "investor_concerns": [
            "Incomplete data room slows diligence and signals operational immaturity",
            f"{len(missing_critical)} critical documents missing" if missing_critical else "No critical blockers if remaining warnings addressed",
        ],
        "required_next_steps": [
            f"Upload missing critical item: {m}" for m in missing_critical[:5]
        ] or ["Complete WARNING items before broad investor outreach"],
        "summary": {
            "pass": sum(1 for c in results.values() for r in c if r["status"] == "PASS"),
            "warning": sum(1 for c in results.values() for r in c if r["status"] == "WARNING"),
            "critical": sum(1 for c in results.values() for r in c if r["status"] == "CRITICAL"),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("profile", type=Path)
    args = parser.parse_args()
    emit_json(audit(load_profile(args.profile)))


if __name__ == "__main__":
    main()
