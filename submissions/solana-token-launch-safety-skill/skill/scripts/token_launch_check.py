#!/usr/bin/env python3
"""Generate a Solana token launch risk checklist from a JSON launch config."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


HIGH_RISK_EXTENSIONS = {
    "permanent_delegate": "Permanent delegate can override user expectations if not governed and disclosed.",
    "transfer_hook": "Transfer hooks add external-program dependency and failure modes.",
    "default_account_state": "Default account state can block receives/transfers without clear UX.",
    "confidential_transfer": "Confidential transfers need wallet, compliance, and support readiness.",
}

COMPATIBILITY_EXTENSIONS = {
    "transfer_fee",
    "metadata_pointer",
    "token_metadata",
    "interest_bearing",
    "scaled_ui_amount",
    "close_mint",
}


def get_path(data: dict[str, Any], *keys: str, default: Any = None) -> Any:
    cur: Any = data
    for key in keys:
        if not isinstance(cur, dict) or key not in cur:
            return default
        cur = cur[key]
    return cur


def add(rows: list[dict[str, str]], severity: str, area: str, finding: str, action: str) -> None:
    rows.append(
        {
            "severity": severity,
            "area": area,
            "finding": finding,
            "action": action,
        }
    )


def analyze(config: dict[str, Any]) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    token_program = str(config.get("token_program", "")).lower().replace("_", "-")
    extensions = {str(x).lower().replace("-", "_") for x in config.get("extensions", [])}

    if token_program not in {"spl-token", "token", "token-2022", "token2022"}:
        add(rows, "HIGH", "Program", "Token program is missing or unrecognized.", "Specify SPL Token Program or Token-2022 and verify the program ID.")

    if token_program in {"token-2022", "token2022"} and not extensions:
        add(rows, "MEDIUM", "Program", "Token-2022 selected with no extensions listed.", "Use legacy SPL Token unless Token-2022 solves a documented requirement.")

    for ext in sorted(extensions & set(HIGH_RISK_EXTENSIONS)):
        add(rows, "HIGH", "Extension", f"{ext} enabled. {HIGH_RISK_EXTENSIONS[ext]}", "Document authority, governance, disclosure, and devnet proof.")

    if extensions and not get_path(config, "ops", "wallet_compatibility_plan"):
        add(rows, "HIGH", "Compatibility", "Extensions are enabled without a wallet/DEX compatibility plan.", "Test wallet display, sends, receives, swaps, explorers, and indexers before mainnet.")

    for ext in sorted(extensions & COMPATIBILITY_EXTENSIONS):
        add(rows, "MEDIUM", "Extension", f"{ext} can affect integrations or user-visible balances.", "Record why it is needed and which integrations have been tested.")

    authorities = config.get("authorities", {})
    if get_path(config, "authorities", "mint_authority", default="missing") not in {"none", None, ""}:
        if not get_path(config, "authorities", "revoke_plan"):
            add(rows, "HIGH", "Authority", "Mint authority is retained without a revoke or governance plan.", "Define supply policy and exact revoke/transfer step.")

    if get_path(config, "authorities", "freeze_authority", default="missing") not in {"none", None, ""}:
        add(rows, "MEDIUM", "Authority", "Freeze authority is retained.", "Document emergency use, approvers, disclosure, and revocation conditions.")

    update_authority = str(authorities.get("update_authority", "")).lower()
    if update_authority in {"", "missing", "single", "single-sig", "hot-wallet", "hot wallet"}:
        add(rows, "MEDIUM", "Metadata", "Metadata update authority is missing or appears single-sig.", "Use multisig/governed authority or make metadata immutable if appropriate.")

    decimals = config.get("decimals")
    if not isinstance(decimals, int) or decimals < 0 or decimals > 9:
        add(rows, "MEDIUM", "Token Design", "Decimals are missing or outside the common 0-9 range.", "Confirm decimals before minting; changing expectations later is painful.")

    if not get_path(config, "supply", "fixed", default=False) and not get_path(config, "supply", "cap"):
        add(rows, "HIGH", "Supply", "Supply model lacks a fixed flag or cap.", "Define fixed versus mintable supply and reconcile allocations.")

    metadata = config.get("metadata", {})
    if not metadata.get("uri"):
        add(rows, "HIGH", "Metadata", "Metadata URI is missing.", "Provide durable metadata JSON and verify wallet/explorer rendering.")
    if metadata.get("immutable") is not True:
        add(rows, "LOW", "Metadata", "Metadata is not explicitly immutable.", "Document update authority and what can change after launch.")

    liquidity = config.get("liquidity", {})
    if liquidity and not liquidity.get("lock_or_burn_plan"):
        add(rows, "MEDIUM", "Liquidity", "Liquidity plan lacks LP lock/burn/custody detail.", "Document LP token custody and public disclosure.")
    if liquidity and not liquidity.get("price_bounds"):
        add(rows, "LOW", "Liquidity", "Initial price/range bounds are not documented.", "Record launch price assumptions and slippage checks.")

    if get_path(config, "ops", "devnet_rehearsal") is not True:
        add(rows, "HIGH", "Operations", "Devnet rehearsal is missing or not confirmed.", "Rehearse final-like mint, metadata, distribution, authorities, and liquidity steps.")
    if not get_path(config, "ops", "incident_plan"):
        add(rows, "MEDIUM", "Operations", "Incident plan is missing.", "Prepare monitoring, rollback communications, and responsible owners.")

    if not rows:
        add(rows, "INFO", "Overall", "No obvious checklist gaps found in the provided config.", "Still verify on-chain state, signatures, and integration behavior before mainnet.")
    return rows


def render(rows: list[dict[str, str]]) -> str:
    out = ["# Solana Token Launch Risk Register", ""]
    out.append("| Severity | Area | Finding | Recommended Action |")
    out.append("| --- | --- | --- | --- |")
    for row in rows:
        out.append(f"| {row['severity']} | {row['area']} | {row['finding']} | {row['action']} |")
    out.append("")
    high = sum(1 for row in rows if row["severity"] == "HIGH")
    medium = sum(1 for row in rows if row["severity"] == "MEDIUM")
    verdict = "Not ready" if high else ("Ready with caveats" if medium else "Ready")
    out.append(f"Verdict: **{verdict}**")
    return "\n".join(out)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", required=True, help="Path to launch JSON config.")
    args = parser.parse_args()

    config_path = Path(args.config)
    config = json.loads(config_path.read_text(encoding="utf-8"))
    print(render(analyze(config)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
