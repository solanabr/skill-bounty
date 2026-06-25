#!/bin/bash

# Solana SaaS Skill — Custom Installer
# Full control over install location, CLAUDE.md placement, and project vs global install.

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

print_banner() {
  echo ""
  echo -e "${MAGENTA}╔══════════════════════════════════════════════════════╗${NC}"
  echo -e "${MAGENTA}║${NC}                                                      ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}   ${CYAN}Solana SaaS Skill${NC} — Custom Installer              ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}║${NC}                                                      ${MAGENTA}║${NC}"
  echo -e "${MAGENTA}╚══════════════════════════════════════════════════════╝${NC}"
  echo ""
}

print_banner

# ── Step 1: Choose install scope ─────────────────────────────────────────────
echo -e "${CYAN}Where should the skill be installed?${NC}"
echo ""
echo "  1) Personal  — ~/.claude/skills/solana-saas/   (available in all projects)"
echo "  2) Project   — ./.claude/skills/solana-saas/   (this project only)"
echo "  3) Custom    — enter a path"
echo ""
read -p "Choice [1]: " scope_choice
scope_choice="${scope_choice:-1}"

case $scope_choice in
  1)
    SKILL_INSTALL_DIR="$HOME/.claude/skills/solana-saas"
    ;;
  2)
    SKILL_INSTALL_DIR="$(pwd)/.claude/skills/solana-saas"
    ;;
  3)
    read -p "Enter full path: " custom_path
    SKILL_INSTALL_DIR="$custom_path/solana-saas"
    ;;
  *)
    echo -e "${RED}Invalid choice.${NC}"
    exit 1
    ;;
esac

echo ""
echo -e "${BLUE}Skill will install to:${NC} $SKILL_INSTALL_DIR"
echo ""

# ── Step 2: Choose CLAUDE.md placement ──────────────────────────────────────
echo -e "${CYAN}Where should CLAUDE.md be placed?${NC}"
echo ""
echo "  1) Personal  — ~/.claude/CLAUDE.md  (applies to all Claude Code sessions)"
echo "  2) Project   — ./.claude/CLAUDE.md  (this project only)"
echo "  3) Skip      — don't modify CLAUDE.md (add skill reference manually)"
echo ""
read -p "Choice [1]: " claude_choice
claude_choice="${claude_choice:-1}"

case $claude_choice in
  1) CLAUDE_MD="$HOME/.claude/CLAUDE.md" ;;
  2) CLAUDE_MD="$(pwd)/.claude/CLAUDE.md" ;;
  3) CLAUDE_MD="" ;;
  *)
    echo -e "${RED}Invalid choice.${NC}"
    exit 1
    ;;
esac

echo ""

# ── Step 3: Confirm ──────────────────────────────────────────────────────────
echo -e "${BLUE}Summary:${NC}"
echo "  Skill: $SKILL_INSTALL_DIR"
[ -n "$CLAUDE_MD" ] && echo "  CLAUDE.md: $CLAUDE_MD" || echo "  CLAUDE.md: skipped"
echo ""
read -p "Proceed? [Y/n] " confirm
confirm="${confirm:-Y}"
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
  echo "Cancelled."
  exit 0
fi

echo ""

# ── Step 4: Install ──────────────────────────────────────────────────────────
echo -e "${CYAN}Installing...${NC}"
echo ""

mkdir -p "$(dirname "$SKILL_INSTALL_DIR")"

if [ -d "$SKILL_INSTALL_DIR" ]; then
  echo -e "${YELLOW}Existing install found — replacing...${NC}"
  rm -rf "$SKILL_INSTALL_DIR"
fi

cp -r "$SCRIPT_DIR/skill" "$SKILL_INSTALL_DIR"
echo -e "${GREEN}✓${NC} Skill files → $SKILL_INSTALL_DIR"

if [ -n "$CLAUDE_MD" ]; then
  mkdir -p "$(dirname "$CLAUDE_MD")"

  if [ -f "$CLAUDE_MD" ] && grep -q "solana-saas" "$CLAUDE_MD" 2>/dev/null; then
    echo -e "${YELLOW}✓${NC} CLAUDE.md already references solana-saas — skipping"
  elif [ -f "$CLAUDE_MD" ]; then
    cat >> "$CLAUDE_MD" << EOF

# Solana SaaS Skill
# See [$SKILL_INSTALL_DIR/SKILL.md]($SKILL_INSTALL_DIR/SKILL.md) for auth, payments, rate limiting, deployment, analytics, and email.
EOF
    echo -e "${GREEN}✓${NC} Appended to $CLAUDE_MD"
  else
    cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD"
    echo -e "${GREEN}✓${NC} Created $CLAUDE_MD"
  fi
fi

echo ""
echo -e "${GREEN}Installation complete!${NC}"
echo ""
echo -e "Start with:"
echo -e "  ${CYAN}/setup-auth${NC}     — Privy auth (email + Solana wallet)"
echo -e "  ${CYAN}/setup-payments${NC} — Lemon Squeezy subscriptions"
echo -e "  ${CYAN}/deploy-vercel${NC}  — deploy checklist"
echo ""
