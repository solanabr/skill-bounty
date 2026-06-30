#!/usr/bin/env python3
"""Tests for read-only Orca wallet-to-position discovery."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_wallet_position_discovery.py"
POSITION_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-position-account.json"
WHIRLPOOL_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-whirlpool-account.json"
DISCOVERY_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-wallet-position-discovery.json"
WALLET = "Wallet111111111111111111111111111111111111111"
TOKEN_ACCOUNT = "TokenAcct11111111111111111111111111111111111"
POSITION_ACCOUNT = "115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea"
POSITION_MINT = "8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo"
WHIRLPOOL_ACCOUNT = "Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A"

spec = importlib.util.spec_from_file_location("orca_wallet_position_discovery", SCRIPT)
assert spec and spec.loader
orca_wallet_position_discovery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_wallet_position_discovery)


def fixture_value(path: pathlib.Path) -> dict[str, object]:
    return json.loads(path.read_text(encoding="utf-8"))["value"]


def parsed_token_account(mint: str = POSITION_MINT, amount: str = "1", decimals: int = 0) -> dict[str, object]:
    return {
        "pubkey": TOKEN_ACCOUNT,
        "account": {
            "owner": orca_wallet_position_discovery.TOKEN_PROGRAM_ID,
            "data": {
                "program": "spl-token",
                "parsed": {
                    "type": "account",
                    "info": {
                        "owner": WALLET,
                        "mint": mint,
                        "tokenAmount": {
                            "amount": amount,
                            "decimals": decimals,
                            "uiAmountString": amount,
                        },
                    },
                },
            },
        },
    }


class OrcaWalletPositionDiscoveryTests(unittest.TestCase):
    def test_discovers_position_from_wallet_and_mint_with_read_only_rpc(self) -> None:
        calls: list[tuple[str, list[object]]] = []

        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            calls.append((method, params))
            self.assertEqual(endpoint, "https://rpc.example/<secret>")
            self.assertEqual(timeout, 4.0)
            if method == "getTokenAccountsByOwner":
                self.assertEqual(params[0], WALLET)
                self.assertEqual(params[1], {"mint": POSITION_MINT})
                return {"context": {"slot": 500}, "value": [parsed_token_account()]}
            if method == "getProgramAccounts":
                self.assertEqual(params[0], orca_wallet_position_discovery.ORCA_WHIRLPOOLS_PROGRAM_ID)
                config = params[1]
                self.assertIn({"dataSize": 216}, config["filters"])
                self.assertIn(
                    {"memcmp": {"offset": 40, "bytes": POSITION_MINT}},
                    config["filters"],
                )
                return [{"pubkey": POSITION_ACCOUNT, "account": fixture_value(POSITION_FIXTURE)}]
            raise AssertionError(f"unexpected method: {method}")

        discovery = orca_wallet_position_discovery.discover_positions(
            wallet=WALLET,
            endpoint="https://rpc.example/<secret>",
            commitment="finalized",
            timeout=4.0,
            position_mint=POSITION_MINT,
            rpc_request=fake_rpc,
        )

        self.assertEqual([call[0] for call in calls], ["getTokenAccountsByOwner", "getProgramAccounts"])
        self.assertEqual(discovery["endpoint"], "https://rpc.example/<redacted>")
        self.assertEqual(discovery["candidate_nft_mints_checked"], 1)
        self.assertEqual(discovery["positions_found"], 1)
        position = discovery["positions"][0]
        self.assertEqual(position["position_account"], POSITION_ACCOUNT)
        self.assertEqual(position["position_mint"], POSITION_MINT)
        self.assertEqual(position["whirlpool_account"], WHIRLPOOL_ACCOUNT)
        self.assertEqual(position["tick_upper_index"], 92525)
        self.assertFalse(discovery["safety"]["signs_or_submits_transactions"])
        self.assertNotIn("sendTransaction", discovery["safety"]["rpc_methods"])

    def test_discovers_then_reviews_first_position_when_requested(self) -> None:
        calls: list[str] = []

        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            calls.append(method)
            if method == "getTokenAccountsByOwner":
                return {"context": {"slot": 500}, "value": [parsed_token_account()]}
            if method == "getProgramAccounts":
                return [{"pubkey": POSITION_ACCOUNT, "account": fixture_value(POSITION_FIXTURE)}]
            if method == "getAccountInfo" and params[0] == POSITION_ACCOUNT:
                return {"context": {"slot": 501}, "value": fixture_value(POSITION_FIXTURE)}
            if method == "getAccountInfo" and params[0] == WHIRLPOOL_ACCOUNT:
                return {"context": {"slot": 502}, "value": fixture_value(WHIRLPOOL_FIXTURE)}
            raise AssertionError(f"unexpected call: {method} {params}")

        demo = orca_wallet_position_discovery.build_discovery_review(
            wallet=WALLET,
            endpoint="https://api.mainnet.solana.com",
            commitment="finalized",
            timeout=3.0,
            position_mint=POSITION_MINT,
            rpc_request=fake_rpc,
        )

        self.assertEqual(
            calls,
            ["getTokenAccountsByOwner", "getProgramAccounts", "getAccountInfo", "getAccountInfo"],
        )
        self.assertEqual(demo["demo_type"], "orca_wallet_position_discovery_review")
        self.assertEqual(demo["discovery"]["positions_found"], 1)
        self.assertEqual(demo["review"]["position_account"], POSITION_ACCOUNT)
        self.assertEqual(demo["review"]["distance_to_upper_ticks"], 1)
        markdown = orca_wallet_position_discovery.as_markdown(demo)
        self.assertIn("## Orca Wallet Position Discovery", markdown)
        self.assertIn("## Live Orca Position Review", markdown)

    def test_filters_non_nft_token_accounts(self) -> None:
        accounts = [
            parsed_token_account(mint="Fungible111111111111111111111111111111111", amount="20", decimals=6),
            parsed_token_account(mint=POSITION_MINT, amount="1", decimals=0),
        ]

        candidates = orca_wallet_position_discovery.parse_candidate_mints(accounts, None, max_candidates=10)

        self.assertEqual([candidate["mint"] for candidate in candidates], [POSITION_MINT])

    def test_blocks_transaction_rpc_methods(self) -> None:
        with self.assertRaisesRegex(ValueError, "not allowed"):
            orca_wallet_position_discovery.ensure_read_only_method("sendTransaction")

    def test_fixture_replay_builds_deterministic_discovery_review(self) -> None:
        demo = orca_wallet_position_discovery.build_from_fixture(
            input_json=str(DISCOVERY_FIXTURE),
            review_first=True,
        )

        self.assertEqual(demo["demo_type"], "orca_wallet_position_discovery_review")
        self.assertEqual(demo["discovery"]["positions_found"], 1)
        self.assertEqual(demo["review"]["whirlpool_account"], WHIRLPOOL_ACCOUNT)
        self.assertEqual(demo["review"]["distance_to_upper_ticks"], 1)


if __name__ == "__main__":
    unittest.main()
