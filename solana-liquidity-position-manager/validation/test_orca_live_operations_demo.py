#!/usr/bin/env python3
"""Tests for live Orca review -> operations memo composition."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_live_operations_demo.py"
POSITION_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-position-account.json"
WHIRLPOOL_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-whirlpool-account.json"
POSITION_ACCOUNT = "115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea"
WHIRLPOOL_ACCOUNT = "Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A"

spec = importlib.util.spec_from_file_location("orca_live_operations_demo", SCRIPT)
assert spec and spec.loader
orca_live_operations_demo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_live_operations_demo)


def fixture_value(path: pathlib.Path) -> dict[str, object]:
    return json.loads(path.read_text(encoding="utf-8"))["value"]


class OrcaLiveOperationsDemoTests(unittest.TestCase):
    def test_builds_memo_from_live_review_without_transaction_actions(self) -> None:
        calls: list[str] = []

        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            calls.append(str(params[0]))
            if params[0] == POSITION_ACCOUNT:
                return {"context": {"slot": 429734230}, "value": fixture_value(POSITION_FIXTURE)}
            if params[0] == WHIRLPOOL_ACCOUNT:
                return {"context": {"slot": 429734263}, "value": fixture_value(WHIRLPOOL_FIXTURE)}
            raise AssertionError(f"unexpected account fetch: {params[0]}")

        demo = orca_live_operations_demo.build_demo(
            position_account=POSITION_ACCOUNT,
            endpoint="https://api.mainnet.solana.com",
            commitment="finalized",
            timeout=3.0,
            rpc_request=fake_rpc,
        )
        markdown = orca_live_operations_demo.as_markdown(demo)

        self.assertEqual(calls, [POSITION_ACCOUNT, WHIRLPOOL_ACCOUNT])
        self.assertEqual(demo["demo_type"], "live_orca_operations_demo")
        self.assertEqual(demo["review"]["distance_to_upper_ticks"], 1)
        self.assertEqual(demo["memo"]["safety"]["signs_or_submits_transactions"], False)
        self.assertTrue(demo["memo"]["safety"]["requires_human_approval"])
        self.assertIn("## Live Orca Position Review", markdown)
        self.assertIn("## Position Summary", markdown)
        self.assertIn("Human approval is required", markdown)


if __name__ == "__main__":
    unittest.main()
