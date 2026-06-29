#!/usr/bin/env bash
#
# Solana RWA Skill — Standard Installer (recommended defaults).
# For full control (location, skip core, CLAUDE.md placement), use ./install-custom.sh
#
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; RED='\033[0;31m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

SKILLS_DIR="$HOME/.claude/skills"
RWA_SKILL_PATH="$SKILLS_DIR/solana-rwa"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

SKIP_CONFIRM=false
while [[ $# -gt 0 ]]; do
  case "$1" in
    -y|--yes) SKIP_CONFIRM=true; shift ;;
    -h|--help)
      echo "Usage: ./install.sh [-y|--yes]"
      echo "Installs solana-rwa (and solana-dev core) to ~/.claude/skills and copies CLAUDE.md."
      echo "For custom options use ./install-custom.sh"
      exit 0 ;;
    *) echo "Unknown option: $1 (use --help)"; exit 1 ;;
  esac
done

echo ""
echo -e "${CYAN}Solana RWA Tokenization & Distribution Skill${NC} — standard install"
echo ""
echo -e "  ${GREEN}•${NC} solana-rwa  → ${CYAN}$RWA_SKILL_PATH${NC}"
echo -e "  ${GREEN}•${NC} solana-dev  → ${CYAN}$CORE_SKILL_PATH${NC}  (core dependency)"
echo -e "  ${GREEN}•${NC} CLAUDE.md   → ${CYAN}$CLAUDE_MD_PATH${NC}"
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
  read -r -p "Proceed? [Y/n] " reply
  if [[ "$reply" =~ ^[Nn]$ ]]; then echo "Cancelled. For options: ./install-custom.sh"; exit 0; fi
fi

mkdir -p "$SKILLS_DIR" "$HOME/.claude"

echo -e "${CYAN}[1/3]${NC} Installing solana-dev-skill (core)…"
if [ -d "$CORE_SKILL_PATH" ]; then
  echo -e "  ${YELLOW}→${NC} already present, leaving as-is"
else
  tmp="$(mktemp -d)"
  if git clone --depth 1 --quiet https://github.com/solana-foundation/solana-dev-skill.git "$tmp" 2>/dev/null; then
    cp -r "$tmp/skill" "$CORE_SKILL_PATH"; rm -rf "$tmp"
    echo -e "  ${GREEN}✓${NC} $CORE_SKILL_PATH"
  else
    rm -rf "$tmp"
    echo -e "  ${YELLOW}!${NC} could not clone solana-dev-skill — install it manually:"
    echo -e "     https://github.com/solana-foundation/solana-dev-skill"
  fi
fi

echo -e "${CYAN}[2/3]${NC} Installing solana-rwa-skill…"
rm -rf "$RWA_SKILL_PATH"; mkdir -p "$RWA_SKILL_PATH"
cp -r "$SOURCE_DIR"/. "$RWA_SKILL_PATH/"
# Bundle the optional agents/commands/rules/scripts alongside the skill for discoverability
for extra in agents commands rules scripts; do
  [ -d "$SCRIPT_DIR/$extra" ] && cp -r "$SCRIPT_DIR/$extra" "$RWA_SKILL_PATH/"
done
echo -e "  ${GREEN}✓${NC} $RWA_SKILL_PATH"

echo -e "${CYAN}[3/3]${NC} Installing CLAUDE.md…"
if [ -f "$CLAUDE_MD_PATH" ]; then
  cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
  echo -e "  ${YELLOW}→${NC} backed up existing to CLAUDE.md.backup"
fi
cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
echo -e "  ${GREEN}✓${NC} $CLAUDE_MD_PATH"

echo ""
echo -e "${GREEN}Done.${NC} Try asking Claude:"
echo -e "  ${CYAN}•${NC} \"Which Token-2022 extensions for a tokenized T-bill with KYC + clawback?\""
echo -e "  ${CYAN}•${NC} \"Snapshot holders of <mint> and plan a USDC dividend\""
echo -e "  ${CYAN}•${NC} \"Build a Merkle claim distributor for this allocation\""
echo ""
