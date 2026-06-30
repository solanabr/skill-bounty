#!/usr/bin/env bash
# Install the Quasar skill into a Claude Code skills directory.
#
# Usage:
#   ./install.sh            # project-local install -> ./.claude/skills/quasar
#   ./install.sh -g         # global install         -> ~/.claude/skills/quasar
#
# Copies skill/SKILL.md + skill/agents/ into <target>/quasar.

set -euo pipefail

SKILL_NAME="quasar"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

GLOBAL=0
if [[ "${1:-}" == "-g" || "${1:-}" == "--global" ]]; then
  GLOBAL=1
fi

if [[ "$GLOBAL" -eq 1 ]]; then
  DEST="$HOME/.claude/skills/$SKILL_NAME"
else
  DEST="$(pwd)/.claude/skills/$SKILL_NAME"
fi

echo "Installing '$SKILL_NAME' skill -> $DEST"

mkdir -p "$DEST"
cp "$SRC_DIR/skill/SKILL.md" "$DEST/"
rm -rf "$DEST/agents"
cp -R "$SRC_DIR/skill/agents" "$DEST/agents"

echo "Done. Entry point: $DEST/SKILL.md"
