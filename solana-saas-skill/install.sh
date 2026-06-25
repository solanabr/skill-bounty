#!/bin/bash

# Solana SaaS Skill — Standard Installer
# Installs with recommended defaults. For custom options, use ./install-custom.sh

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILLS_DIR="$HOME/.claude/skills"
SAAS_SKILL_PATH="$SKILLS_DIR/solana-saas"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

print_banner() {
  echo ""
  echo -e "${MAGENTA}╔══════════════════════════════════════════════════════╗${NC}"
  echo -e "${MAGENTA}║${NC}                                                      ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}   ${CYAN}Solana SaaS Skill${NC} for Claude Code                  ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}   ${WHITE}Auth · Payments · Rate Limiting · Analytics${NC}        ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}                                                      ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}   ${YELLOW}by Superteam Brazil${NC}                               ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}                                                      ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}╚══════════════════════════════════════════════════════╝${NC}"
  echo ""
}

print_help() {
  echo "Solana SaaS Skill — Standard Installer"
  echo ""
  echo "Usage: ./install.sh [OPTIONS]"
  echo ""
  echo "Installs with defaults:"
  echo "  - Skill location: ~/.claude/skills/solana-saas/"
  echo "  - Appends skill reference to ~/.claude/CLAUDE.md"
  echo ""
  echo "Options:"
  echo "  -y, --yes      Skip confirmation"
  echo "  -h, --help     Show this help"
  echo ""
  echo "For custom install location, use: ./install-custom.sh"
}

for arg in "$@"; do
  case $arg in
    -h|--help) print_help; exit 0 ;;
  esac
done

YES=false
for arg in "$@"; do
  case $arg in
    -y|--yes) YES=true ;;
  esac
done

print_banner

echo -e "${BLUE}Install location:${NC} $SAAS_SKILL_PATH"
echo -e "${BLUE}CLAUDE.md:${NC}        $CLAUDE_MD_PATH"
echo ""

if [ "$YES" = false ]; then
  read -p "Proceed? [Y/n] " confirm
  confirm="${confirm:-Y}"
  if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    echo "Cancelled."
    exit 0
  fi
fi

echo ""
echo -e "${CYAN}Installing skill...${NC}"

mkdir -p "$SKILLS_DIR"

if [ -d "$SAAS_SKILL_PATH" ]; then
  echo -e "${YELLOW}Existing install found — updating...${NC}"
  rm -rf "$SAAS_SKILL_PATH"
fi

cp -r "$SCRIPT_DIR/skill" "$SAAS_SKILL_PATH"
echo -e "${GREEN}✓${NC} Skill files installed at $SAAS_SKILL_PATH"

mkdir -p "$(dirname "$CLAUDE_MD_PATH")"

SKILL_ENTRY="
# Solana SaaS Skill
# Loaded from: $SAAS_SKILL_PATH/SKILL.md

> See [solana-saas/SKILL.md]($SAAS_SKILL_PATH/SKILL.md) for auth, payments, rate limiting, deployment, analytics, and email patterns.
"

if [ -f "$CLAUDE_MD_PATH" ]; then
  if grep -q "solana-saas" "$CLAUDE_MD_PATH" 2>/dev/null; then
    echo -e "${YELLOW}✓${NC} CLAUDE.md already references solana-saas skill"
  else
    echo "$SKILL_ENTRY" >> "$CLAUDE_MD_PATH"
    echo -e "${GREEN}✓${NC} Appended skill reference to $CLAUDE_MD_PATH"
  fi
else
  cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
  echo -e "${GREEN}✓${NC} Created $CLAUDE_MD_PATH"
fi

echo ""
echo -e "${GREEN}Done!${NC} Solana SaaS Skill installed."
echo ""
echo -e "Next steps:"
echo -e "  ${CYAN}/setup-auth${NC}     — scaffold Privy auth in your project"
echo -e "  ${CYAN}/setup-payments${NC} — scaffold Lemon Squeezy subscriptions"
echo -e "  ${CYAN}/deploy-vercel${NC}  — deploy with env var checklist"
echo ""
echo -e "For custom install: ${YELLOW}./install-custom.sh${NC}"
echo ""
