#!/usr/bin/env python3
"""Tests for live Meteora DLMM pool review."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "meteora_live_pool_review.py"
FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "meteora-live-pool-page.json"
POOL_ADDRESS = "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6"

spec = importlib.util.spec_from_file_location("meteora_live_pool_review", SCRIPT)
assert spec and spec.loader
meteora_live_pool_review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(meteora_live_pool_review)


class MeteoraLivePoolReviewTests(unittest.TestCase):
    def test_builds_pool_level_review_from_api_payload(self) -> None:
        payload = json.loads(FIXTURE.read_text(encoding="utf-8"))

        review = meteora_live_pool_review.build_review_from_payload(payload, POOL_ADDRESS)
        markdown = meteora_live_pool_review.as_markdown(review)

        self.assertEqual(review["review_type"], "meteora_dlmm_live_pool_review")
        self.assertEqual(review["pool_address"], POOL_ADDRESS)
        self.assertEqual(review["pair"], "SOL-USDC")
        self.assertEqual(review["bin_step"], 4)
        self.assertGreater(review["tvl"], 0)
        self.assertGreater(review["current_price"], 0)
        self.assertGreater(review["volume_24h"], 0)
        self.assertIn("user position account or wallet", review["missing_inputs_before_position_memo"])
        self.assertFalse(review["safety"]["signs_or_submits_transactions"])
        self.assertIn("## Meteora DLMM Live Pool Review", markdown)
        self.assertIn("Pool-level proof", markdown)
        self.assertIn("Human approval is required", markdown)

    def test_blocks_unknown_pool_address(self) -> None:
        payload = json.loads(FIXTURE.read_text(encoding="utf-8"))

        with self.assertRaisesRegex(ValueError, "pool address not found"):
            meteora_live_pool_review.build_review_from_payload(payload, "11111111111111111111111111111111")


if __name__ == "__main__":
    unittest.main()
