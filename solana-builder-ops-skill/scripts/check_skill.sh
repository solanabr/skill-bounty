#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILL_DIR="$ROOT_DIR/skill"
ENTRY="$SKILL_DIR/SKILL.md"

fail() {
  echo "check failed: $*" >&2
  exit 1
}

[[ -f "$ENTRY" ]] || fail "missing skill/SKILL.md"

grep -q '^---$' "$ENTRY" || fail "SKILL.md missing YAML frontmatter"
grep -q '^name: solana-builder-ops$' "$ENTRY" || fail "SKILL.md missing expected name"
grep -q '^description: ' "$ENTRY" || fail "SKILL.md missing description"

for linked in \
  opportunity-triage.md \
  reputation-safe-contribution.md \
  submission-pack.md \
  payment-watch.md \
  human-comms.md; do
  [[ -f "$SKILL_DIR/$linked" ]] || fail "missing skill/$linked"
done

for file in "$ROOT_DIR"/commands/*.md "$ROOT_DIR"/agents/*.md; do
  [[ -f "$file" ]] || fail "missing command or agent files"
done

if grep -RniE '(BEGIN [A-Z ]*PRIVATE KEY|sk-[A-Za-z0-9_-]{20,}|0x[0-9A-Fa-f]{40}|glasserdraco@gmail\\.com)' "$ROOT_DIR" \
  --exclude-dir=.git --exclude-dir=.scratch --exclude='check_skill.sh'; then
  fail "potential secret or user-specific identifier found"
fi

bash -n "$ROOT_DIR/install.sh"
bash -n "$ROOT_DIR/scripts/check_skill.sh"

echo "ok: solana-builder-ops skill files look consistent"
