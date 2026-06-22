#!/usr/bin/env bash
set -euo pipefail

YES=false
if [[ "${1:-}" == "-y" || "${1:-}" == "--yes" ]]; then
  YES=true
elif [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  cat <<'HELP'
Solana Payment Ops Skill installer

Usage:
  ./install.sh       Interactive install to ~/.claude/skills
  ./install.sh -y    Non-interactive install

For project-local or custom paths, use ./install-custom.sh.
HELP
  exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"
SKILLS_DIR="$HOME/.claude/skills"
TARGET_DIR="$SKILLS_DIR/solana-payment-ops"
CLAUDE_TARGET="$HOME/.claude/CLAUDE.md"

echo "Solana Payment Ops Skill"
echo "Target skill: $TARGET_DIR"
echo "Claude config: $CLAUDE_TARGET"
echo

if [[ "$YES" != "true" ]]; then
  read -r -p "Proceed with installation? [Y/n] " reply
  if [[ "$reply" =~ ^[Nn]$ ]]; then
    echo "Installation cancelled."
    exit 0
  fi
fi

mkdir -p "$SKILLS_DIR" "$HOME/.claude"

if [[ -d "$TARGET_DIR" ]]; then
  rm -rf "$TARGET_DIR"
fi

mkdir -p "$TARGET_DIR"
cp -R "$SOURCE_DIR"/. "$TARGET_DIR"/

if [[ -f "$CLAUDE_TARGET" ]]; then
  cp "$CLAUDE_TARGET" "$CLAUDE_TARGET.backup"
fi
cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_TARGET"

echo "Installed solana-payment-ops skill to $TARGET_DIR"
echo "If needed, install solana-dev-skill separately from https://github.com/solana-foundation/solana-dev-skill"

