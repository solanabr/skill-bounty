#!/usr/bin/env bash
# Install the solana-x402-seller-security skill into an agent skills directory.
# Usage:
#   bash install.sh [TARGET_SKILLS_DIR]
# If no target is given, auto-detects ~/.claude/skills, else ./.cursor/skills.
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="solana-x402-seller-security"

pick_target() {
  if [ "${1:-}" != "" ]; then echo "$1"; return; fi
  if [ -d "$HOME/.claude" ]; then echo "$HOME/.claude/skills"; return; fi
  if [ -d ".cursor" ]; then echo "./.cursor/skills"; return; fi
  echo "$HOME/.claude/skills"
}

TARGET="$(pick_target "${1:-}")"
DEST="$TARGET/$SKILL_NAME"

echo "Installing '$SKILL_NAME' -> $DEST"
mkdir -p "$DEST"
cp -R "$SRC_DIR/skill/." "$DEST/"
cp "$SRC_DIR/LICENSE" "$DEST/LICENSE" 2>/dev/null || true

echo "Done."
echo "Entry point: $DEST/SKILL.md"
echo "Run the checker:  node \"$DEST/checker/x402-seller-lint.mjs\" <your-seller-src>"

# Optional sanity check (non-fatal).
if command -v node >/dev/null 2>&1; then
  echo "Running skill self-tests..."
  node --test "$DEST/checker/x402-seller-lint.test.mjs" >/dev/null 2>&1 \
    && echo "Self-tests: PASS" \
    || echo "Self-tests: could not run here (Node >= 18 required) — non-fatal."
fi
