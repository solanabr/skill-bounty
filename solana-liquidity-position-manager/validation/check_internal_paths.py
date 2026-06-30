#!/usr/bin/env python3
"""Check that markdown inline-code path references resolve."""

from __future__ import annotations

import pathlib
import re
import sys


ROOT = pathlib.Path(__file__).resolve().parents[1]
PATH_PREFIXES = (
    ".github/",
    "BENCHMARK.md",
    "EVALUATION.md",
    "JUDGE_GUIDE.md",
    "REAL_ACCOUNT_PROOF.md",
    "README.md",
    "LICENSE",
    "install.sh",
    "package.json",
    "pnpm-lock.yaml",
    "skill/",
    "validation/",
)
MARKDOWN_FILES = [
    ROOT / "README.md",
    ROOT / "JUDGE_GUIDE.md",
    ROOT / "EVALUATION.md",
    ROOT / "REAL_ACCOUNT_PROOF.md",
    ROOT / "skill" / "SKILL.md",
    *sorted((ROOT / "skill" / "references").glob("*.md")),
    *sorted((ROOT / "skill" / "examples").glob("*.md")),
    ROOT / "validation" / "checklist.md",
    ROOT / "validation" / "validation-report.md",
]


def extract_candidate_paths(text: str) -> set[str]:
    candidates: set[str] = set()
    for match in re.finditer(r"`([^`]+)`", text):
        value = match.group(1).strip()
        if value.startswith(PATH_PREFIXES):
            candidates.add(value.rstrip("/"))
    return candidates


def main() -> int:
    missing: list[str] = []
    for markdown_file in MARKDOWN_FILES:
        text = markdown_file.read_text(encoding="utf-8")
        for candidate in extract_candidate_paths(text):
            if not (ROOT / candidate).exists():
                missing.append(f"{markdown_file.relative_to(ROOT)} -> {candidate}")

    if missing:
        print("Missing internal path references:", file=sys.stderr)
        for item in missing:
            print(f"- {item}", file=sys.stderr)
        return 1
    print("internal path check passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
