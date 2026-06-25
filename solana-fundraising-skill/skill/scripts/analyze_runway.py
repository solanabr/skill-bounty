#!/usr/bin/env python3
"""Runway and treasury analysis engine."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_profile


def analyze(treasury_usd: float, burn_usd: float, revenue_usd: float, headcount: int = 0) -> dict:
    net_burn = max(burn_usd - revenue_usd, 0)
    runway = treasury_usd / net_burn if net_burn > 0 else float("inf")

    if runway == float("inf"):
        risk = "Low"
    elif runway >= 18:
        risk = "Low"
    elif runway >= 12:
        risk = "Medium"
    elif runway >= 6:
        risk = "High"
    else:
        risk = "Critical"

    funding_rec = []
    if runway < 6:
        funding_rec.extend([
            "Urgent: extend runway via grants, revenue, or bridge financing",
            "Reduce burn 20–30% within 60 days",
            "Target 12+ months runway from next raise",
        ])
    elif runway < 12:
        funding_rec.extend([
            "Begin fundraise prep now — typical seed process takes 3–6 months",
            "Apply for non-dilutive Solana ecosystem grants",
            "Model scenario with 25% burn reduction",
        ])
    else:
        funding_rec.extend([
            "Runway adequate for planned milestones before raise",
            "Build investor pipeline 2–3 months before capital need",
        ])

    operating_pct = 60
    reserve_pct = 30
    strategic_pct = 10
    if runway < 12:
        operating_pct, reserve_pct, strategic_pct = 70, 25, 5

    return {
        "treasury_usd": treasury_usd,
        "monthly_burn_usd": burn_usd,
        "monthly_revenue_usd": revenue_usd,
        "net_monthly_burn_usd": net_burn,
        "runway_months": round(runway, 1) if runway != float("inf") else "infinite",
        "headcount": headcount,
        "risk_assessment": risk,
        "funding_recommendations": funding_rec,
        "treasury_allocation_suggestions": {
            "operating_stables_pct": operating_pct,
            "reserve_stables_pct": reserve_pct,
            "strategic_sol_or_yield_pct": strategic_pct,
            "notes": [
                "Keep 6+ months operating expenses in stables",
                "Avoid speculative treasury positions pre-raise",
                "Document treasury policy for investor data room",
            ],
        },
        "disclaimer": "Informational only — not financial advice. Consult qualified advisors for treasury decisions.",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("profile", type=Path, nargs="?", help="Optional YAML profile with treasury section")
    parser.add_argument("--treasury", type=float, default=0)
    parser.add_argument("--burn", type=float, default=0)
    parser.add_argument("--revenue", type=float, default=0)
    parser.add_argument("--headcount", type=int, default=0)
    args = parser.parse_args()

    if args.profile:
        p = load_profile(args.profile)
        t = p.get("treasury", {})
        treasury = t.get("balance_usd", args.treasury)
        burn = t.get("monthly_burn_usd", args.burn)
        revenue = t.get("monthly_revenue_usd", args.revenue)
        headcount = t.get("headcount", args.headcount)
    else:
        treasury, burn, revenue, headcount = args.treasury, args.burn, args.revenue, args.headcount

    emit_json(analyze(treasury, burn, revenue, headcount))


if __name__ == "__main__":
    main()
