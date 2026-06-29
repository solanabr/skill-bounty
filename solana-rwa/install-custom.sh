#!/usr/bin/env bash
#
# Solana RWA Skill — Custom Installer (full control).
#   - choose personal (~/.claude) or project (./.claude) scope
#   - skip the solana-dev core if you already have it
#   - choose whether to copy CLAUDE.md
#
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

echo ""
echo -e "${CYAN}Solana RWA Skill — custom install${NC}"
echo ""

# 1) Scope
echo "Install location:"
echo "  1) Personal  (~/.claude/skills)"
echo "  2) Project   (./.claude/skills, in the current directory)"
read -r -p "Choose [1/2] (default 1): " loc; loc="${loc:-1}"
if [ "$loc" = "2" ]; then BASE="$(pwd)/.claude"; else BASE="$HOME/.claude"; fi
SKILLS_DIR="$BASE/skills"
RWA_SKILL_PATH="$SKILLS_DIR/solana-rwa"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"

# 2) Core skill
INSTALL_CORE=true
if [ -d "$CORE_SKILL_PATH" ]; then
  echo -e "${YELLOW}→${NC} solana-dev already present at $CORE_SKILL_PATH — skipping core."
  INSTALL_CORE=false
else
  read -r -p "Install solana-dev core dependency? [Y/n]: " c
  [[ "$c" =~ ^[Nn]$ ]] && INSTALL_CORE=false
fi

# 3) CLAUDE.md
read -r -p "Copy CLAUDE.md to $BASE/CLAUDE.md? [y/N]: " cm
COPY_CLAUDE=false; [[ "$cm" =~ ^[Yy]$ ]] && COPY_CLAUDE=true

echo ""
mkdir -p "$SKILLS_DIR"

if [ "$INSTALL_CORE" = true ]; then
  echo -e "${CYAN}[core]${NC} cloning solana-dev-skill…"
  tmp="$(mktemp -d)"
  if git clone --depth 1 --quiet https://github.com/solana-foundation/solana-dev-skill.git "$tmp" 2>/dev/null; then
    rm -rf "$CORE_SKILL_PATH"; cp -r "$tmp/skill" "$CORE_SKILL_PATH"; rm -rf "$tmp"
    echo -e "  ${GREEN}✓${NC} $CORE_SKILL_PATH"
  else
    rm -rf "$tmp"; echo -e "  ${YELLOW}!${NC} clone failed — install manually from solana-foundation/solana-dev-skill"
  fi
fi

echo -e "${CYAN}[skill]${NC} installing solana-rwa…"
rm -rf "$RWA_SKILL_PATH"; mkdir -p "$RWA_SKILL_PATH"
cp -r "$SOURCE_DIR"/. "$RWA_SKILL_PATH/"
for extra in agents commands rules scripts; do
  [ -d "$SCRIPT_DIR/$extra" ] && cp -r "$SCRIPT_DIR/$extra" "$RWA_SKILL_PATH/"
done
echo -e "  ${GREEN}✓${NC} $RWA_SKILL_PATH"

if [ "$COPY_CLAUDE" = true ]; then
  mkdir -p "$BASE"
  [ -f "$BASE/CLAUDE.md" ] && cp "$BASE/CLAUDE.md" "$BASE/CLAUDE.md.backup"
  cp "$SCRIPT_DIR/CLAUDE.md" "$BASE/CLAUDE.md"
  echo -e "  ${GREEN}✓${NC} $BASE/CLAUDE.md"
fi

echo ""
echo -e "${GREEN}Done.${NC} Skill entry: $RWA_SKILL_PATH/SKILL.md"
echo ""
