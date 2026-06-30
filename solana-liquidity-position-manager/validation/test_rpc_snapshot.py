#!/usr/bin/env python3
"""Unit tests for the read-only RPC snapshot helper."""

from __future__ import annotations

import importlib.util
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill" / "scripts" / "rpc_snapshot.py"

spec = importlib.util.spec_from_file_location("rpc_snapshot", SCRIPT)
assert spec and spec.loader
rpc_snapshot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rpc_snapshot)


class RpcSnapshotTests(unittest.TestCase):
    def test_endpoint_label_redacts_api_key_urls(self) -> None:
        label = rpc_snapshot.endpoint_label("https://example.rpc.provider/path?api-key=secret")

        self.assertEqual(label, "https://example.rpc.provider/<redacted>")
        self.assertNotIn("secret", label)

    def test_fetch_snapshot_uses_only_read_methods(self) -> None:
        calls: list[str] = []

        def fake_rpc(endpoint: str, method: str, params: list[object], timeout: float) -> object:
            calls.append(method)
            self.assertEqual(endpoint, "https://rpc.example/<secret>")
            self.assertEqual(timeout, 2.0)
            if method == "getSlot":
                return 123
            if method == "getMultipleAccounts":
                self.assertEqual(params[0], ["Account111"])
                return {
                    "context": {"slot": 123},
                    "value": [
                        {
                            "lamports": 1000,
                            "owner": "Owner111",
                            "executable": False,
                            "rentEpoch": 1,
                            "data": ["AQIDBA==", "base64"],
                        }
                    ],
                }
            if method == "getTokenAccountBalance":
                return {
                    "context": {"slot": 124},
                    "value": {"amount": "42", "decimals": 6, "uiAmountString": "0.000042"},
                }
            raise AssertionError(f"unexpected method: {method}")

        snapshot = rpc_snapshot.fetch_snapshot(
            endpoint="https://rpc.example/<secret>",
            accounts=["Account111"],
            token_accounts=["Token111"],
            commitment="finalized",
            timeout=2.0,
            rpc_request=fake_rpc,
        )

        self.assertEqual(calls, ["getSlot", "getMultipleAccounts", "getTokenAccountBalance"])
        self.assertEqual(snapshot["endpoint"], "https://rpc.example/<redacted>")
        self.assertEqual(snapshot["slot"], 123)
        self.assertTrue(snapshot["accounts"][0]["exists"])
        self.assertEqual(snapshot["accounts"][0]["data_length"], 4)
        self.assertFalse(snapshot["safety"]["signs_or_submits_transactions"])


if __name__ == "__main__":
    unittest.main()
