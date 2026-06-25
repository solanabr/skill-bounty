#!/usr/bin/env python3
"""Investor matching engine."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_json, load_profile, repo_path

WEIGHTS = {
    "stage": 0.35,
    "sector": 0.25,
    "solana": 0.20,
    "check_size": 0.10,
    "geography": 0.10,
}

SOLANA_SCORE = {"high": 1.0, "medium": 0.6, "low": 0.3}


def parse_check_mid(check_size: str) -> float:
    digits = []
    current = ""
    for ch in check_size.replace(",", ""):
        if ch.isdigit() or ch == ".":
            current += ch
        elif current:
            digits.append(float(current))
            current = ""
    if current:
        digits.append(float(current))
    if not digits:
        return 1_000_000
    if len(digits) == 1:
        return digits[0]
    return (digits[0] + digits[-1]) / 2


def stage_fit(profile_stage: str, investor_stages: list[str]) -> float:
    order = ["pre-seed", "seed", "series-a", "series-b", "growth"]
    if profile_stage in investor_stages:
        return 1.0
    try:
        pi = order.index(profile_stage)
    except ValueError:
        return 0.5
    best = max((abs(pi - order.index(s)) for s in investor_stages if s in order), default=3)
    return max(0.2, 1.0 - best * 0.25)


def sector_fit(profile_sectors: list[str], investor_sectors: list[str]) -> float:
    if not profile_sectors:
        return 0.5
    overlap = set(s.lower() for s in profile_sectors) & set(s.lower() for s in investor_sectors)
    return len(overlap) / max(len(profile_sectors), 1)


def check_size_fit(target_raise: float, check_size: str) -> float:
    mid = parse_check_mid(check_size)
    if target_raise <= 0:
        return 0.7
    ratio = mid / target_raise
    if 0.3 <= ratio <= 3.0:
        return 1.0
    if 0.1 <= ratio <= 5.0:
        return 0.6
    return 0.3


def geography_fit(profile_geo: str, investor_loc: str) -> float:
    if not profile_geo or profile_geo.lower() == "global":
        return 0.8
    pg = profile_geo.lower()
    il = investor_loc.lower()
    if pg in il or il == "global":
        return 1.0
    regions = {
        "us": ["san francisco", "new york", "austin", "menlo", "palo alto", "los angeles", "chicago", "boulder"],
        "asia": ["singapore", "hong kong", "tokyo", "dubai"],
        "europe": ["london", "berlin", "amsterdam", "paris", "prague", "brussels"],
    }
    for region, cities in regions.items():
        if any(c in pg for c in cities) and any(c in il for c in cities):
            return 0.9
    return 0.5


def outreach_angle(investor: dict, profile: dict) -> str:
    name = profile.get("name", "the project")
    sector = profile.get("sector", ["Solana"])[0]
    traction = profile.get("traction", {})
    hook = ""
    if traction.get("monthly_active_users"):
        hook = f"{traction['monthly_active_users']:,} MAU"
    elif traction.get("tvl_usd"):
        hook = f"${traction['tvl_usd']:,} TVL"
    elif profile.get("product", {}).get("status") == "live":
        hook = "live on Solana mainnet"
    thesis = investor.get("portfolio_themes", ["Solana"])[0]
    return (
        f"Reference {investor['name']}'s focus on {thesis} and connect {name}'s {sector} traction"
        f"{(' (' + hook + ')') if hook else ''} to their Solana portfolio."
    )


def match_investors(profile: dict, investors: list[dict], top: int = 15) -> dict:
    stage = profile.get("stage", "seed")
    sectors = profile.get("sector", [])
    target_raise = profile.get("fundraising", {}).get("target_raise_usd", 0)
    geography = profile.get("location", "Global")

    ranked = []
    for inv in investors:
        scores = {
            "stage": stage_fit(stage, inv["stage"]),
            "sector": sector_fit(sectors, inv["sector"]),
            "solana": SOLANA_SCORE.get(inv["solana_focus"], 0.5),
            "check_size": check_size_fit(target_raise, inv["check_size"]),
            "geography": geography_fit(geography, inv["location"]),
        }
        fit = sum(scores[k] * WEIGHTS[k] for k in WEIGHTS) * 100
        reasons = []
        if scores["stage"] >= 0.8:
            reasons.append(f"Stage fit: {stage}")
        if scores["sector"] >= 0.5:
            reasons.append(f"Sector overlap: {', '.join(set(sectors) & set(inv['sector'])) or 'adjacent'}")
        if inv["solana_focus"] == "high":
            reasons.append("High Solana ecosystem focus")
        if scores["check_size"] >= 0.8 and target_raise:
            reasons.append(f"Check size aligns with ${target_raise:,.0f} target")

        ranked.append({
            "name": inv["name"],
            "fit_score": round(fit, 1),
            "fit_reasons": reasons or ["General crypto fund with portfolio overlap potential"],
            "outreach_angle": outreach_angle(inv, profile),
            "website": inv["website"],
            "check_size": inv["check_size"],
            "investment_thesis": inv["investment_thesis"][:200],
            "source_url": inv["source_url"],
        })

    ranked.sort(key=lambda x: x["fit_score"], reverse=True)
    return {
        "profile": profile.get("name", "Unknown"),
        "stage": stage,
        "target_raise_usd": target_raise,
        "matches": ranked[:top],
        "disclaimer": "Verify investor thesis and activity before outreach. Do not fabricate introductions.",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("profile", type=Path)
    parser.add_argument("--top", type=int, default=15)
    parser.add_argument("--db", type=Path, default=repo_path("investors", "investors.json"))
    args = parser.parse_args()
    profile = load_profile(args.profile)
    investors = load_json(args.db)
    emit_json(match_investors(profile, investors, args.top))


if __name__ == "__main__":
    main()
