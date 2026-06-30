#!/usr/bin/env python3
"""Unit tests for the Orca Whirlpools Position account decoder."""

from __future__ import annotations

import importlib.util
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_position_decode.py"
FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-position-account.json"

spec = importlib.util.spec_from_file_location("orca_position_decode", SCRIPT)
assert spec and spec.loader
orca_position_decode = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_position_decode)


class OrcaPositionDecodeTests(unittest.TestCase):
    def test_decodes_orca_position_fixture(self) -> None:
        raw = orca_position_decode.load_account_data(str(FIXTURE), None)
        decoded = orca_position_decode.decode_position(raw)

        self.assertEqual(decoded["account_type"], "orca_whirlpools_position")
        self.assertEqual(decoded["data_length"], 216)
        self.assertEqual(decoded["discriminator_hex"], "aabc8fe47a40f7d0")
        self.assertEqual(decoded["liquidity"], "123456789012345678901234567890")
        self.assertEqual(decoded["tick_lower_index"], -44364)
        self.assertEqual(decoded["tick_upper_index"], 44364)
        self.assertEqual(decoded["fee_owed_a"], "42000")
        self.assertEqual(decoded["fee_owed_b"], "73000")
        self.assertEqual(decoded["reward_infos"][0]["amount_owed"], "11")
        self.assertEqual(decoded["reward_infos"][1]["amount_owed"], "22")

    def test_rejects_wrong_length(self) -> None:
        with self.assertRaisesRegex(ValueError, "expected 216 bytes"):
            orca_position_decode.decode_position(b"too-short")

    def test_rejects_wrong_discriminator(self) -> None:
        raw = bytearray(orca_position_decode.load_account_data(str(FIXTURE), None))
        raw[0] ^= 1

        with self.assertRaisesRegex(ValueError, "discriminator"):
            orca_position_decode.decode_position(bytes(raw))


if __name__ == "__main__":
    unittest.main()
