#!/usr/bin/env python3
"""Tokenomics risk scoring engine."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_profile


def risk_level(score: float) -> str:
    if score >= 70:
        return "Low"
    if score >= 40:
        return "Medium"
    return "High"


def score_tokenomics(profile: dict) -> dict:
    token = profile.get("tokenomics", {})
    if not token.get("has_token"):
        return {
            "risk_score": 0,
            "note": "No token — evaluate whether a token is required for business model",
            "centralization": "N/A",
            "liquidity": "N/A",
            "treasury_health": "N/A",
            "vesting_risks": "N/A",
            "sustainability": "N/A",
            "recommendations": [
                "Document whether fundraising is equity-only or includes token warrants",
                "If planning a token, draft allocation before investor conversations",
            ],
        }

    team = token.get("team_allocation_pct", 25)
    investors = token.get("investor_allocation_pct", 20)
    treasury = token.get("treasury_allocation_pct", 15)
    community = token.get("community_allocation_pct", 30)
    liquidity = token.get("liquidity_allocation_pct", 10)
    vesting = token.get("vesting_months", 0)
    cliff = token.get("cliff_months", 0)
    governance = token.get("governance_live", False)

    centralization_score = 100
    if team > 20:
        centralization_score -= (team - 20) * 3
    if investors > 25:
        centralization_score -= (investors - 25) * 2
    if not governance:
        centralization_score -= 15

    liquidity_score = 100
    if liquidity < 5:
        liquidity_score -= 30
    if not token.get("liquidity_plan"):
        liquidity_score -= 25
    if not token.get("mm_partner"):
        liquidity_score -= 10

    treasury_score = 100
    if treasury < 10:
        treasury_score -= 20
    if not token.get("treasury_multisig"):
        treasury_score -= 25
    if not token.get("runway_months_from_treasury", 0):
        treasury_score -= 15

    vesting_score = 100
    if vesting < 12:
        vesting_score -= 30
    if cliff < 6:
        vesting_score -= 20
    if token.get("team_unlock_at_tge_pct", 0) > 10:
        vesting_score -= 25

    sustainability_score = 100
    if not token.get("utility_clear"):
        sustainability_score -= 30
    if not token.get("fee_revenue_model"):
        sustainability_score -= 15
    if community < 15:
        sustainability_score -= 10

    dimensions = {
        "centralization": max(0, centralization_score),
        "liquidity": max(0, liquidity_score),
        "treasury_health": max(0, treasury_score),
        "vesting_risks": max(0, vesting_score),
        "sustainability": max(0, sustainability_score),
    }

    composite = round(sum(dimensions.values()) / len(dimensions), 1)
    analysis = {k: {"score": round(v, 1), "risk": risk_level(v)} for k, v in dimensions.items()}

    recs = []
    if team > 20:
        recs.append(f"Reduce team allocation from {team}% toward 15–20% seed norm")
    if vesting < 24:
        recs.append("Extend team/investor vesting to 24–48 months with 6–12 month cliff")
    if liquidity < 10:
        recs.append("Increase liquidity allocation and document MM/launch plan")
    if not token.get("treasury_multisig"):
        recs.append("Move treasury to Squads or equivalent multisig with published policy")
    if not token.get("utility_clear"):
        recs.append("Define non-speculative token utility tied to product usage")
    if not recs:
        recs.append("Tokenomics within 2026 Solana seed norms — focus on execution and disclosure")

    return {
        "risk_score": composite,
        "risk_tier": risk_level(composite),
        "analysis": analysis,
        "allocation_summary": {
            "team_pct": team,
            "investor_pct": investors,
            "treasury_pct": treasury,
            "community_pct": community,
            "liquidity_pct": liquidity,
        },
        "benchmark_notes": [
            "Seed norm: team 15–20%, investors 15–25%, vesting 24–48mo",
            "Document unlock schedule in investor data room",
            "Align TGE unlocks with product milestones where possible",
        ],
        "recommendations": recs,
        "disclaimer": "Informational analysis only — not investment or legal advice.",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("profile", type=Path)
    args = parser.parse_args()
    emit_json(score_tokenomics(load_profile(args.profile)))


if __name__ == "__main__":
    main()
