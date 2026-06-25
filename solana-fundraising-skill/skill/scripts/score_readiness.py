#!/usr/bin/env python3
"""Deterministic fundraising readiness scoring engine."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _lib import emit_json, load_profile, repo_path

WEIGHTS = {
    "team": 25,
    "product": 20,
    "traction": 20,
    "tokenomics": 15,
    "security": 10,
    "market": 10,
}


def clamp(value: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, value))


def score_team(profile: dict) -> tuple[float, list[str], list[str]]:
    team = profile.get("team", {})
    signals = []
    gaps = []
    score = 0.0
    max_pts = WEIGHTS["team"]

    if team.get("founders_full_time"):
        score += 6
        signals.append("Founders full-time committed")
    else:
        gaps.append("Founders not full-time")

    if team.get("technical_founder"):
        score += 5
        signals.append("Technical founder on team")
    else:
        gaps.append("No identified technical founder")

    years = team.get("domain_experience_years", 0)
    if years >= 5:
        score += 5
        signals.append(f"{years}+ years domain experience")
    elif years >= 2:
        score += 3
    else:
        gaps.append("Limited domain experience")

    if team.get("prior_exits"):
        score += 4
        signals.append("Prior exits or successful projects")
    elif team.get("prior_crypto_experience"):
        score += 2

    if team.get("key_hires", 0) >= 2:
        score += 3
        signals.append("Key hires beyond founders")
    else:
        gaps.append("Lean team without key hires")

    if team.get("credible_advisors"):
        score += 2
        signals.append("Credible advisors engaged")

    return clamp(score / max_pts) * max_pts, signals, gaps


def score_product(profile: dict) -> tuple[float, list[str], list[str]]:
    product = profile.get("product", {})
    signals, gaps = [], []
    score = 0.0
    max_pts = WEIGHTS["product"]

    status = product.get("status", "idea")
    status_scores = {"live": 8, "beta": 6, "alpha": 4, "prototype": 2, "idea": 0}
    score += status_scores.get(status, 0)
    if status in {"live", "beta"}:
        signals.append(f"Product status: {status}")
    else:
        gaps.append(f"Product still at {status} stage")

    if product.get("solana_native"):
        score += 4
        signals.append("Solana-native architecture")
    else:
        gaps.append("Weak Solana-native positioning")

    if product.get("demo_ready"):
        score += 3
        signals.append("Demo-ready for investors")

    if product.get("open_source"):
        score += 2
        signals.append("Open-source components")

    if product.get("audited_codebase"):
        score += 3
        signals.append("Codebase security reviewed")

    return clamp(score / max_pts) * max_pts, signals, gaps


def score_traction(profile: dict) -> tuple[float, list[str], list[str]]:
    traction = profile.get("traction", {})
    signals, gaps = [], []
    score = 0.0
    max_pts = WEIGHTS["traction"]

    users = traction.get("monthly_active_users", 0)
    if users >= 10000:
        score += 8
        signals.append(f"{users:,} MAU")
    elif users >= 1000:
        score += 5
        signals.append(f"{users:,} MAU")
    elif users >= 100:
        score += 2
    else:
        gaps.append("Low user traction")

    revenue = traction.get("monthly_revenue_usd", 0)
    if revenue >= 50000:
        score += 6
        signals.append(f"${revenue:,}/mo revenue")
    elif revenue >= 5000:
        score += 4
        signals.append(f"${revenue:,}/mo revenue")
    elif revenue > 0:
        score += 2
    else:
        gaps.append("No meaningful revenue")

    tvl = traction.get("tvl_usd", 0)
    if tvl >= 1_000_000:
        score += 4
        signals.append(f"${tvl:,} TVL")
    elif tvl >= 100_000:
        score += 2

    if traction.get("retention_rate", 0) >= 0.3:
        score += 2
        signals.append("Healthy retention")

    return clamp(score / max_pts) * max_pts, signals, gaps


def score_tokenomics(profile: dict) -> tuple[float, list[str], list[str]]:
    token = profile.get("tokenomics", {})
    signals, gaps = [], []
    score = 0.0
    max_pts = WEIGHTS["tokenomics"]

    if not token.get("has_token"):
        gaps.append("No token — evaluate if needed for round")
        return 5.0, signals, gaps

    team_pct = token.get("team_allocation_pct", 100)
    if team_pct <= 20:
        score += 4
        signals.append(f"Team allocation {team_pct}% within norms")
    else:
        gaps.append(f"Team allocation {team_pct}% above typical seed norms")

    investor_pct = token.get("investor_allocation_pct", 0)
    if 10 <= investor_pct <= 25:
        score += 3
        signals.append("Investor allocation within seed range")

    if token.get("vesting_months", 0) >= 12:
        score += 3
        signals.append("Vesting schedule defined")
    else:
        gaps.append("Insufficient vesting clarity")

    if token.get("utility_clear"):
        score += 3
        signals.append("Clear token utility")
    else:
        gaps.append("Token utility unclear")

    if token.get("liquidity_plan"):
        score += 2
        signals.append("Liquidity plan documented")

    return clamp(score / max_pts) * max_pts, signals, gaps


def score_security(profile: dict) -> tuple[float, list[str], list[str]]:
    sec = profile.get("security", {})
    signals, gaps = [], []
    score = 0.0
    max_pts = WEIGHTS["security"]

    if sec.get("audit_completed"):
        score += 4
        signals.append("Security audit completed")
    elif sec.get("audit_scheduled"):
        score += 2
    else:
        gaps.append("No completed security audit")

    if sec.get("bug_bounty"):
        score += 2
        signals.append("Bug bounty program")

    if sec.get("multisig_treasury"):
        score += 2
        signals.append("Multisig treasury")

    if sec.get("incident_response_plan"):
        score += 2
        signals.append("Incident response plan")

    return clamp(score / max_pts) * max_pts, signals, gaps


def score_market(profile: dict) -> tuple[float, list[str], list[str]]:
    market = profile.get("market", {})
    signals, gaps = [], []
    score = 0.0
    max_pts = WEIGHTS["market"]

    if market.get("tam_usd", 0) >= 1_000_000_000:
        score += 3
        signals.append("Large addressable market")
    elif market.get("tam_usd", 0) >= 100_000_000:
        score += 2

    if market.get("clear_wedge"):
        score += 3
        signals.append("Clear market wedge")
    else:
        gaps.append("Market wedge not differentiated")

    if market.get("competition_assessed"):
        score += 2
        signals.append("Competitive landscape mapped")

    if market.get("solana_timing_fit"):
        score += 2
        signals.append("Strong Solana ecosystem timing")

    return clamp(score / max_pts) * max_pts, signals, gaps


def build_recommendations(total: float, gaps: list[str], profile: dict) -> list[str]:
    actions = []
    stage = profile.get("stage", "seed")

    if total < 50:
        actions.append("Delay institutional fundraise; focus on product and initial traction")
    if "No meaningful revenue" in gaps and stage != "pre-seed":
        actions.append("Establish revenue or strong usage metrics before seed outreach")
    if any("audit" in g.lower() for g in gaps):
        actions.append("Schedule security audit or formal code review before mainnet scale")
    if any("traction" in g.lower() or "MAU" in g for g in gaps):
        actions.append("Run 8-week growth sprint with measurable on-chain or product KPIs")
    if any("token" in g.lower() for g in gaps):
        actions.append("Finalize tokenomics one-pager with vesting and liquidity plan")
    if not actions:
        actions.append("Prepare data room and targeted investor list for active outreach")
    return actions


def build_milestones(profile: dict, total: float) -> list[str]:
    milestones = []
    if total < 60:
        milestones.extend([
            "Ship demo-ready product on Solana devnet/mainnet",
            "Reach 500+ active users or $5K MRR",
            "Publish security and tokenomics documentation",
        ])
    elif total < 75:
        milestones.extend([
            "Close 3+ LOIs or design partners",
            "Complete audit or formal security review",
            "Build 25-investor targeted outreach list",
        ])
    else:
        milestones.extend([
            "Open data room and begin structured fundraise",
            "Secure lead investor conversations",
            "Target 12–18 month runway from round",
        ])
    return milestones


def score_profile(profile: dict) -> dict:
    categories = {}
    all_signals: list[str] = []
    all_gaps: list[str] = []

    scorers = [
        ("team", score_team),
        ("product", score_product),
        ("traction", score_traction),
        ("tokenomics", score_tokenomics),
        ("security", score_security),
        ("market", score_market),
    ]

    for name, fn in scorers:
        pts, signals, gaps = fn(profile)
        categories[name] = {"score": round(pts, 1), "max": WEIGHTS[name]}
        all_signals.extend(signals)
        all_gaps.extend(gaps)

    total = round(sum(c["score"] for c in categories.values()), 1)
    critical = [g for g in all_gaps if any(k in g.lower() for k in ("audit", "traction", "full-time", "no meaningful"))]

    return {
        "readiness_score": total,
        "max_score": 100,
        "categories": categories,
        "strengths": all_signals[:8],
        "weaknesses": all_gaps[:8],
        "critical_risks": critical[:5] or ["Fundraise timing risk if metrics do not improve before outreach"],
        "recommended_actions": build_recommendations(total, all_gaps, profile),
        "next_milestones": build_milestones(profile, total),
        "assumptions": [
            "Scores based on self-reported profile data",
            "Scores above 80 are rare and require exceptional evidence",
            "Qualitative investor perception may differ from numeric score",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Score fundraising readiness")
    parser.add_argument("profile", type=Path, help="YAML or JSON founder profile")
    args = parser.parse_args()
    profile = load_profile(args.profile)
    emit_json(score_profile(profile))


if __name__ == "__main__":
    main()
