#!/usr/bin/env python3
"""Tests for deterministic Meteora DLMM active-bin review."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "meteora_dlmm_active_bin_review.py"
FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "meteora-active-bin-out.json"

spec = importlib.util.spec_from_file_location("meteora_dlmm_active_bin_review", SCRIPT)
assert spec and spec.loader
meteora_dlmm_active_bin_review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(meteora_dlmm_active_bin_review)


class MeteoraDlmmActiveBinReviewTests(unittest.TestCase):
    def test_detects_active_bin_outside_user_distribution(self) -> None:
        data = json.loads(FIXTURE.read_text(encoding="utf-8"))

        review = meteora_dlmm_active_bin_review.build_review(data)
        markdown = meteora_dlmm_active_bin_review.as_markdown(review)

        self.assertEqual(review["protocol"], "meteora_dlmm")
        self.assertEqual(review["active_bin_status"], "above_distribution")
        self.assertEqual(review["distance_to_upper_bins"], -5)
        self.assertEqual(review["monitoring_urgency"], "high")
        self.assertIn("active bin has left the user's liquidity distribution", review["operator_summary"])
        self.assertIn("current token inventory", review["missing_inputs_before_rebalance"])
        self.assertFalse(review["safety"]["signs_or_submits_transactions"])
        self.assertTrue(review["safety"]["requires_human_approval"])
        self.assertIn("## Meteora DLMM Active-Bin Review", markdown)
        self.assertIn("Active bin status: above_distribution", markdown)
        self.assertIn("Human approval is required", markdown)

    def test_rejects_invalid_bin_range(self) -> None:
        data = json.loads(FIXTURE.read_text(encoding="utf-8"))
        data["lower_bin_id"] = 216
        data["upper_bin_id"] = 190

        with self.assertRaisesRegex(ValueError, "lower_bin_id must be <= upper_bin_id"):
            meteora_dlmm_active_bin_review.build_review(data)


if __name__ == "__main__":
    unittest.main()
