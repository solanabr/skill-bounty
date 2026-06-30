#!/usr/bin/env python3
"""Tests for deterministic Orca operations memo generation."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_operations_memo.py"
FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-live-review-output.json"

spec = importlib.util.spec_from_file_location("orca_operations_memo", SCRIPT)
assert spec and spec.loader
orca_operations_memo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_operations_memo)


class OrcaOperationsMemoTests(unittest.TestCase):
    def test_memo_contains_required_judge_behavior(self) -> None:
        review = json.loads(FIXTURE.read_text(encoding="utf-8"))

        memo = orca_operations_memo.build_memo(review)
        markdown = orca_operations_memo.as_markdown(memo)

        self.assertEqual(memo["observed_facts"]["range_status"], "in_range")
        self.assertIn("1 tick(s) from upper boundary", memo["range_health"])
        self.assertIn("current token inventory", memo["missing_inputs_before_rebalance"])
        self.assertIn("hold range and monitor if thesis is unchanged", memo["review_options"])
        self.assertIn("harvest-only after refreshing fee/reward growth", memo["review_options"])
        self.assertIn("widen range if boundary risk is too high for the operator cadence", memo["review_options"])
        self.assertIn("recenter only after inventory, costs, and slippage are refreshed", memo["review_options"])
        self.assertFalse(memo["safety"]["signs_or_submits_transactions"])
        self.assertTrue(memo["safety"]["requires_human_approval"])
        self.assertIn("## Range Health", markdown)
        self.assertIn("## Missing Inputs Before Rebalance", markdown)
        self.assertIn("## Review Options", markdown)
        self.assertIn("Human approval is required", markdown)

    def test_rejects_unlinked_position(self) -> None:
        review = json.loads(FIXTURE.read_text(encoding="utf-8"))
        review["position_links_to_whirlpool"] = False

        with self.assertRaisesRegex(ValueError, "does not link"):
            orca_operations_memo.build_memo(review)


if __name__ == "__main__":
    unittest.main()
