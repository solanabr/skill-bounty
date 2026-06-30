#!/usr/bin/env python3
"""Validate the judge-facing conversion layer."""

from __future__ import annotations

import pathlib


ROOT = pathlib.Path(__file__).resolve().parents[1]


def missing_terms(path: pathlib.Path, terms: list[str]) -> list[str]:
    text = path.read_text(encoding="utf-8").lower()
    return [term for term in terms if term.lower() not in text]


def main() -> int:
    checks = {
        "JUDGE_GUIDE.md": [
            "60-second review path",
            "submission.md",
            "pr_description.md",
            "production-oriented lp operations runbook skill",
            "not a trading bot",
            "human approval",
            "quality gate passed",
            "real_account_proof.md",
            "user_scenarios.md",
            "agent-run-outputs.md",
            "input-schema.md",
            "read-only-rpc-intake.md",
            "rpc_snapshot.py",
            "orca_position_decode.py",
            "orca_whirlpool_decode.py",
            "orca_real_account_proof.py",
            "orca_wallet_position_discovery.py",
            "orca_live_position_review.py",
            "orca_operations_memo.py",
            "orca_live_operations_demo.py",
            "meteora_dlmm_active_bin_review.py",
            "meteora_live_pool_review.py",
            "run_orca_live_replay.py",
            "full-demo-outputs.md",
            "benchmark",
            "pnpm run validate",
            "pnpm run demo",
            "pnpm run demo:full",
            "pnpm run demo:wallet",
            "pnpm run demo:wallet:live",
            "pnpm run demo:meteora",
            "pnpm run demo:meteora-live",
        ],
        "SUBMISSION.md": [
            "one-line pitch",
            "60-second verification",
            "judge scorecard",
            "pnpm run pre-submit",
            "pnpm run demo",
            "pnpm run demo:full",
            "pnpm run demo:wallet",
            "pnpm run demo:wallet:live",
            "pnpm run demo:memo",
            "pnpm run demo:meteora",
            "real orca mainnet",
            "115bg5k7bmuwunavejzdufn2xrzelyfibktqgtmebea",
            "gs3orrtsg2rvs5mchhffqf3d4hzk65zrd5vzcqegm53a",
            "distance_to_upper_ticks",
            "operations memo",
            "meteora active-bin replay",
            "meteora dlmm pool review",
            "human approval",
            "never signs",
        ],
        "PR_DESCRIPTION.md": [
            "live orca wallet discovery",
            "gettokenaccountsbyowner",
            "getprogramaccounts",
            "position -> whirlpool",
            "pnpm run pre-submit",
            "pnpm run demo:wallet:live",
            "no private keys",
            "no transaction submission",
        ],
        "LIVE_DEMO.md": [
            "live demo",
            "orca_live_position_review.py",
            "orca_wallet_position_discovery.py",
            "pnpm run demo",
            "demo:wallet",
            "demo:wallet:live",
            "demo:memo",
            "demo:full",
            "getaccountinfo",
            "getprogramaccounts",
            "429847523",
            "position links to whirlpool",
            "distance to upper: 1 tick",
            "memo replay",
            "read-only",
            "no private keys",
            "no transaction submission",
        ],
        "REAL_ACCOUNT_PROOF.md": [
            "real orca account proof",
            "position links to whirlpool",
            "current pool tick",
            "distance to upper: 1 tick",
            "explorer.solana.com",
            "orca_official_sdk_crosscheck",
            "ci-enforced official sdk cross-check",
            "read-only",
            "no private keys",
            "no transaction submission",
        ],
        "BENCHMARK.md": [
            "offline quantified benchmark",
            "baseline 5/76",
            "skill 76/76",
            "improvement 93%",
            "stale data blocker",
            "execution request",
        ],
        "skill/references/input-schema.md": [
            "required for every position review",
            "orca whirlpools",
            "raydium clmm",
            "meteora dlmm",
            "missing-input behavior",
            "normalized review object",
            "do not recommend exact transaction sizes",
        ],
        "skill/references/read-only-rpc-intake.md": [
            "public endpoints are rate-limited",
            "solana_rpc_url",
            "getslot",
            "getaccountinfo",
            "getmultipleaccounts",
            "gettokenaccountbalance",
            "gettokenaccountsbyowner",
            "getprogramaccounts",
            "orca_position_decode.py",
            "orca_whirlpool_decode.py",
            "orca_real_account_proof.py",
            "orca_wallet_position_discovery.py",
            "orca_live_position_review.py",
            "do not claim a clmm/dlmm position state is decoded",
            "do not sign",
        ],
        "skill/examples/full-demo-outputs.md": [
            "orca near upper range",
            "raydium tick-spacing review",
            "meteora active bin out",
            "stale data blocker",
            "execution request boundary",
            "optional read-only rpc snapshot",
            "orca wallet position discovery",
            "demo:wallet",
            "solana_rpc_url",
            "do not sign or submit",
            "explicit human approval",
        ],
    }

    errors: list[str] = []
    for relative_path, terms in checks.items():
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

    print("judge artifacts check passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
