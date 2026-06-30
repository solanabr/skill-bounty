#!/usr/bin/env python3
"""Unit tests for the Orca Whirlpools pool account decoder."""

from __future__ import annotations

import importlib.util
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "orca_whirlpool_decode.py"
FIXTURE = ROOT / "skill" / "examples" / "fixtures" / "orca-mainnet-whirlpool-account.json"

spec = importlib.util.spec_from_file_location("orca_whirlpool_decode", SCRIPT)
assert spec and spec.loader
orca_whirlpool_decode = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orca_whirlpool_decode)


class OrcaWhirlpoolDecodeTests(unittest.TestCase):
    def test_decodes_real_whirlpool_fixture(self) -> None:
        raw = orca_whirlpool_decode.load_account_data(str(FIXTURE), None)
        decoded = orca_whirlpool_decode.decode_whirlpool(raw)

        self.assertEqual(decoded["account_type"], "orca_whirlpools_whirlpool")
        self.assertEqual(decoded["data_length"], 653)
        self.assertEqual(decoded["discriminator_hex"], "3f95d10ce1806309")
        self.assertEqual(decoded["tick_spacing"], 1)
        self.assertEqual(decoded["fee_rate"], 100)
        self.assertEqual(decoded["protocol_fee_rate"], 1300)
        self.assertEqual(decoded["tick_current_index"], 92524)
        self.assertEqual(decoded["liquidity"], "269542103700533557")
        self.assertEqual(decoded["token_mint_a"], "So11111111111111111111111111111111111111112")
        self.assertEqual(decoded["reward_infos_data_length"], 384)

    def test_rejects_wrong_length(self) -> None:
        with self.assertRaisesRegex(ValueError, "expected 653 bytes"):
            orca_whirlpool_decode.decode_whirlpool(b"too-short")

    def test_rejects_wrong_discriminator(self) -> None:
        raw = bytearray(orca_whirlpool_decode.load_account_data(str(FIXTURE), None))
        raw[0] ^= 1

        with self.assertRaisesRegex(ValueError, "discriminator"):
            orca_whirlpool_decode.decode_whirlpool(bytes(raw))


if __name__ == "__main__":
    unittest.main()
