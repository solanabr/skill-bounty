#!/usr/bin/env python3
"""Integration-style tests for the real Orca account proof runner."""

from __future__ import annotations

import importlib.util
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_real_account_proof.py"
POSITION_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-position-account.json"
WHIRLPOOL_FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-whirlpool-account.json"

spec = importlib.util.spec_from_file_location("orca_real_account_proof", SCRIPT)
assert spec and spec.loader
orca_real_account_proof = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_real_account_proof)


class OrcaRealAccountProofTests(unittest.TestCase):
    def test_builds_near_upper_range_proof(self) -> None:
        proof = orca_real_account_proof.build_proof(str(POSITION_FIXTURE), str(WHIRLPOOL_FIXTURE))

        self.assertTrue(proof["position_links_to_whirlpool"])
        self.assertEqual(proof["range_status"], "in_range")
        self.assertEqual(proof["tick_current_index"], 92524)
        self.assertEqual(proof["tick_lower_index"], 90966)
        self.assertEqual(proof["tick_upper_index"], 92525)
        self.assertEqual(proof["distance_to_upper_ticks"], 1)
        self.assertEqual(proof["distance_to_lower_ticks"], 1558)
        self.assertEqual(proof["monitoring_urgency"], "high")
        self.assertFalse(proof["safety"]["signs_or_submits_transactions"])

    def test_rejects_mismatched_whirlpool(self) -> None:
        proof = orca_real_account_proof.build_proof(str(POSITION_FIXTURE), str(WHIRLPOOL_FIXTURE))
        proof["whirlpool_account"] = "not-the-linked-whirlpool"

        with self.assertRaisesRegex(ValueError, "does not match"):
            orca_real_account_proof.validate_linked_accounts(proof)


if __name__ == "__main__":
    unittest.main()
