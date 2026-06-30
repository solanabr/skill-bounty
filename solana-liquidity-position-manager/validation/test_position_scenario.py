#!/usr/bin/env python3
"""Unit tests for the deterministic position scenario helper."""

from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "position_scenario.py"

spec = importlib.util.spec_from_file_location("position_scenario", SCRIPT)
assert spec and spec.loader
position_scenario = importlib.util.module_from_spec(spec)
spec.loader.exec_module(position_scenario)


class PositionScenarioTests(unittest.TestCase):
    def test_in_range_near_upper_boundary(self) -> None:
        report = position_scenario.build_report(
            {
                "protocol": "orca",
                "pair": "SOL/USDC",
                "current_price": 171,
                "lower_price": 125,
                "upper_price": 180,
                "fees": 42,
                "estimated_il": 65,
                "rebalance_cost": 3,
            }
        )

        self.assertEqual(report["status"], "in_range")
        self.assertEqual(report["monitoring_urgency"], "medium")
        self.assertEqual(report["nearest_boundary"], "upper")
        self.assertEqual(report["net_context"], -26)
        self.assertEqual(report["net_context_label"], "estimated_drag_exceeds_fees_rewards")
        self.assertIn("Set a warning alert", " ".join(report["safe_next_actions"]))

    def test_out_of_range_is_high_urgency(self) -> None:
        report = position_scenario.build_report(
            {
                "protocol": "meteora",
                "pair": "SOL/USDC",
                "unit": "bin",
                "risk_profile": "conservative",
                "current_price": 221,
                "lower_price": 190,
                "upper_price": 216,
            }
        )

        self.assertEqual(report["status"], "above_range")
        self.assertEqual(report["monitoring_urgency"], "high")
        self.assertIn("active bin", " ".join(report["alert_plan"]))

    def test_invalid_range_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "lower_price must be lower"):
            position_scenario.build_report(
                {
                    "protocol": "raydium",
                    "pair": "USDC/USDT",
                    "current_price": 1.0,
                    "lower_price": 1.01,
                    "upper_price": 1.0,
                }
            )

    def test_fixture_cli_outputs_markdown(self) -> None:
        fixture = ROOT / "skill" / "examples" / "fixtures" / "orca-sol-usdc-near-upper.json"
        result = subprocess.run(
            [sys.executable, str(SCRIPT), "--input-json", str(fixture), "--format", "markdown"],
            check=True,
            capture_output=True,
            text=True,
        )

        self.assertIn("## Position Summary", result.stdout)
        self.assertIn("Monitoring urgency: medium", result.stdout)
        self.assertIn("Net context: -26.0", result.stdout)


if __name__ == "__main__":
    unittest.main()
