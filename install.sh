#!/usr/bin/env bash
set -e

# solana-oracle-guard-skill installer
# Usage: ./install.sh [-y] [--project] [--path /custom/path]

SKILL_NAME="solana-oracle-guard-skill"
REPO_URL="https://github.com/smilewithkhushi/skill-bounty"

# Defaults
INSTALL_DIR="$HOME/.claude/skills"
NON_INTERACTIVE=false
PROJECT_MODE=false
CUSTOM_PATH=""

# Parse args
while [[ $# -gt 0 ]]; do
  case $1 in
    -y|--yes) NON_INTERACTIVE=true; shift ;;
    --project) PROJECT_MODE=true; shift ;;
    --path) CUSTOM_PATH="$2"; shift 2 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

if [ -n "$CUSTOM_PATH" ]; then
  INSTALL_DIR="$CUSTOM_PATH"
elif $PROJECT_MODE; then
  INSTALL_DIR="$(pwd)/.claude/skills"
fi

echo ""
echo "  ┌─────────────────────────────────────────┐"
echo "  │   solana-oracle-guard-skill installer   │"
echo "  │   Oracle safety layer for Pyth +        │"
echo "  │   Switchboard integrations              │"
echo "  └─────────────────────────────────────────┘"
echo ""
echo "  Install location: $INSTALL_DIR/$SKILL_NAME"
echo ""

if ! $NON_INTERACTIVE; then
  read -rp "  Proceed? [Y/n] " confirm
  confirm="${confirm:-Y}"
  if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    echo "  Cancelled."
    exit 0
  fi
fi

mkdir -p "$INSTALL_DIR"

DEST="$INSTALL_DIR/$SKILL_NAME"

if [ -d "$DEST" ]; then
  echo "  Updating existing installation at $DEST..."
  cd "$DEST" && git pull --quiet
else
  echo "  Cloning $SKILL_NAME..."
  git clone --quiet "$REPO_URL" "$DEST"
fi

echo ""
echo "  ✅ Installed: $DEST"
echo ""
echo "  To use in Claude Code, add to your CLAUDE.md:"
echo ""
echo "    When working with Pyth or Switchboard oracle feeds:"
echo "    Read \$HOME/.claude/skills/solana-oracle-guard-skill/skill/SKILL.md"
echo ""
echo "  Available commands: /audit-oracle, /check-feed-health"
echo "  Available agent:    oracle-auditor"
echo ""
