#!/usr/bin/env python3
"""Unit tests for live read-only Orca Position review."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_live_position_review.py"
POSITION_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-position-account.json"
WHIRLPOOL_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-whirlpool-account.json"
POSITION_ACCOUNT = "115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea"
WHIRLPOOL_ACCOUNT = "Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A"

spec = importlib.util.spec_from_file_location("orca_live_position_review", SCRIPT)
assert spec and spec.loader
orca_live_position_review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_live_position_review)


def fixture_value(path: pathlib.Path) -> dict[str, object]:
    return json.loads(path.read_text(encoding="utf-8"))["value"]


class OrcaLivePositionReviewTests(unittest.TestCase):
    def test_fetches_position_then_linked_whirlpool_with_read_only_rpc(self) -> None:
        calls: list[tuple[str, list[object]]] = []

        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            calls.append((method, params))
            self.assertEqual(endpoint, "https://rpc.example/<secret>")
            self.assertEqual(timeout, 3.0)
            self.assertEqual(method, "getAccountInfo")
            pubkey = params[0]
            if pubkey == POSITION_ACCOUNT:
                return {"context": {"slot": 429734230}, "value": fixture_value(POSITION_FIXTURE)}
            if pubkey == WHIRLPOOL_ACCOUNT:
                return {"context": {"slot": 429734263}, "value": fixture_value(WHIRLPOOL_FIXTURE)}
            raise AssertionError(f"unexpected account fetch: {pubkey}")

        review = orca_live_position_review.build_live_review(
            position_account=POSITION_ACCOUNT,
            endpoint="https://rpc.example/<secret>",
            commitment="finalized",
            timeout=3.0,
            rpc_request=fake_rpc,
        )

        self.assertEqual([call[0] for call in calls], ["getAccountInfo", "getAccountInfo"])
        self.assertEqual(calls[0][1][0], POSITION_ACCOUNT)
        self.assertEqual(calls[1][1][0], WHIRLPOOL_ACCOUNT)
        self.assertEqual(review["review_type"], "live_orca_position_review")
        self.assertEqual(review["endpoint"], "https://rpc.example/<redacted>")
        self.assertEqual(review["position_account"], POSITION_ACCOUNT)
        self.assertEqual(review["whirlpool_account"], WHIRLPOOL_ACCOUNT)
        self.assertTrue(review["position_links_to_whirlpool"])
        self.assertEqual(review["tick_current_index"], 92524)
        self.assertEqual(review["tick_upper_index"], 92525)
        self.assertEqual(review["distance_to_upper_ticks"], 1)
        self.assertEqual(review["monitoring_urgency"], "high")
        self.assertFalse(review["safety"]["signs_or_submits_transactions"])

    def test_missing_position_account_blocks_review(self) -> None:
        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            return {"context": {"slot": 1}, "value": None}

        with self.assertRaisesRegex(ValueError, "position account not found"):
            orca_live_position_review.build_live_review(
                position_account=POSITION_ACCOUNT,
                endpoint="https://rpc.example",
                commitment="finalized",
                timeout=3.0,
                rpc_request=fake_rpc,
            )

    def test_markdown_memo_surfaces_live_review_signal(self) -> None:
        review = {
            "position_account": POSITION_ACCOUNT,
            "whirlpool_account": WHIRLPOOL_ACCOUNT,
            "position_context_slot": 429734230,
            "whirlpool_context_slot": 429734263,
            "position_links_to_whirlpool": True,
            "tick_lower_index": 90966,
            "tick_upper_index": 92525,
            "tick_current_index": 92524,
            "range_status": "in_range",
            "distance_to_upper_ticks": 1,
            "monitoring_urgency": "high",
            "endpoint": "https://api.mainnet.solana.com",
        }

        memo = orca_live_position_review.as_markdown(review)

        self.assertIn("## Live Orca Position Review", memo)
        self.assertIn("Distance to upper: 1 tick(s)", memo)
        self.assertIn("Monitoring urgency: high", memo)
        self.assertIn("Safety: read-only", memo)


if __name__ == "__main__":
    unittest.main()
