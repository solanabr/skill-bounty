#!/usr/bin/env bash
# Installer for the Solana Attestation (SAS) skill.
# Copies the skill into ~/.claude/skills so Claude Code / Codex can route to it.
set -euo pipefail

SKILL_NAME="solana-attestation"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_ROOT="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
DEST_DIR="$DEST_ROOT/$SKILL_NAME"

echo "Installing '$SKILL_NAME' skill -> $DEST_DIR"

mkdir -p "$DEST_ROOT"
rm -rf "$DEST_DIR"
cp -R "$SRC_DIR/skill" "$DEST_DIR"

echo "Done. Entry point: $DEST_DIR/SKILL.md"
echo "Open a new Claude Code session and ask about Solana attestations / credentials to trigger it."
