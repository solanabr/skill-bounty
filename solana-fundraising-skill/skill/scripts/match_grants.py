#!/usr/bin/env python3
"""Grant and program matching engine."""

from __future__ import annotations

import argparse
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_json, load_profile, repo_path


def stage_fit(profile_stage: str, grant_stages: list[str]) -> float:
    if profile_stage in grant_stages:
        return 1.0
    order = ["pre-seed", "seed", "series-a"]
    try:
        pi = order.index(profile_stage)
    except ValueError:
        return 0.5
    return max(0.3, 1.0 - min(abs(pi - order.index(s)) for s in grant_stages if s in order) * 0.3)


def category_fit(profile_sectors: list[str], grant_categories: list[str]) -> float:
    if not profile_sectors:
        return 0.5
    overlap = set(s.lower() for s in profile_sectors) & set(c.lower() for c in grant_categories)
    return len(overlap) / max(len(profile_sectors), 1)


def deadline_score(deadline: str) -> float:
    if deadline.lower() in {"rolling", "cohort-based", "periodic", "annual", "event-based", "varies"}:
        return 0.9
    try:
        dt = datetime.strptime(deadline, "%Y-%m-%d")
        days = (dt - datetime(2026, 1, 15)).days
        if days < 0:
            return 0.2
        if days <= 90:
            return 1.0
        return 0.7
    except ValueError:
        return 0.8


def match_grants(profile: dict, grants: list[dict], top: int = 15) -> dict:
    stage = profile.get("stage", "seed")
    sectors = profile.get("sector", [])

    ranked = []
    for g in grants:
        s_stage = stage_fit(stage, g["stage"])
        s_cat = category_fit(sectors, g["category"])
        s_dead = deadline_score(g["deadline"])
        fit = (s_stage * 0.4 + s_cat * 0.45 + s_dead * 0.15) * 100

        reasons = []
        if s_stage >= 0.8:
            reasons.append(f"Stage match: {stage}")
        if s_cat >= 0.5:
            reasons.append(f"Category fit: {', '.join(set(sectors) & set(g['category'])) or 'adjacent'}")
        if g["type"] == "grant" and stage == "pre-seed":
            reasons.append("Non-dilutive funding option")

        ranked.append({
            "name": g["name"],
            "type": g["type"],
            "fit_score": round(fit, 1),
            "fit_reasons": reasons or ["General Solana ecosystem program"],
            "amount_range": g["amount_range"],
            "deadline": g["deadline"],
            "url": g["url"],
            "eligibility": g["eligibility"],
            "application_notes": g["application_notes"],
        })

    ranked.sort(key=lambda x: x["fit_score"], reverse=True)
    return {
        "profile": profile.get("name", "Unknown"),
        "matches": ranked[:top],
        "disclaimer": "Grant acceptance not guaranteed. Verify deadlines on official URLs.",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("profile", type=Path)
    parser.add_argument("--top", type=int, default=15)
    parser.add_argument("--db", type=Path, default=repo_path("grants", "grants.json"))
    args = parser.parse_args()
    emit_json(match_grants(load_profile(args.profile), load_json(args.db), args.top))


if __name__ == "__main__":
    main()
