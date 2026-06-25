"""Tests for Solana Fundraising Skill engines."""

import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "skill" / "scripts"
FIXTURE = ROOT / "tests" / "fixtures" / "sample-profile.yaml"


def run_script(script: str, *args: str) -> dict:
    result = subprocess.run(
        [sys.executable, str(SCRIPTS / script), str(FIXTURE), *args],
        capture_output=True,
        text=True,
        cwd=str(ROOT),
    )
    if result.returncode != 0:
        raise RuntimeError(f"{script} failed: {result.stderr}")
    return json.loads(result.stdout)


class TestScoring(unittest.TestCase):
    def test_readiness_bounds(self):
        data = run_script("score_readiness.py")
        self.assertGreaterEqual(data["readiness_score"], 0)
        self.assertLessEqual(data["readiness_score"], 100)
        self.assertEqual(data["max_score"], 100)

    def test_readiness_categories(self):
        data = run_script("score_readiness.py")
        total = sum(c["score"] for c in data["categories"].values())
        self.assertAlmostEqual(total, data["readiness_score"], places=1)

    def test_tokenomics_output(self):
        data = run_script("score_tokenomics.py")
        self.assertIn("risk_score", data)
        self.assertIn("recommendations", data)


class TestMatching(unittest.TestCase):
    def test_investor_match(self):
        data = run_script("match_investors.py", "--top", "5")
        self.assertEqual(len(data["matches"]), 5)
        scores = [m["fit_score"] for m in data["matches"]]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_grant_match(self):
        data = run_script("match_grants.py", "--top", "5")
        self.assertEqual(len(data["matches"]), 5)


class TestRunway(unittest.TestCase):
    def test_runway_from_profile(self):
        data = run_script("analyze_runway.py")
        self.assertIn("runway_months", data)
        self.assertIn("risk_assessment", data)


class TestDataRoom(unittest.TestCase):
    def test_audit(self):
        data = run_script("audit_data_room.py")
        self.assertIn("summary", data)
        self.assertGreater(data["summary"]["pass"], 0)


class TestDataSchemas(unittest.TestCase):
    def test_validate_data(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "tests" / "validate_data.py")],
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
