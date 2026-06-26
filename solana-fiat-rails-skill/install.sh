#!/bin/bash

# Solana Fiat Rails Skill — Standard Installer
# Installs to ~/.claude/skills/solana-fiat-rails/ with default settings.
# For custom location or project-level install, use ./install-custom.sh

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"
SKILLS_DIR="$HOME/.claude/skills"
INSTALL_PATH="$SKILLS_DIR/solana-fiat-rails"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

print_help() {
  echo "Solana Fiat Rails Skill — Standard Installer"
  echo ""
  echo "Usage: ./install.sh [OPTIONS]"
  echo ""
  echo "Installs to: ~/.claude/skills/solana-fiat-rails/"
  echo ""
  echo "Options:"
  echo "  -y, --yes    Skip confirmation prompt"
  echo "  -h, --help   Show this help"
  echo ""
  echo "For project-level or custom path install: ./install-custom.sh"
}

SKIP_CONFIRM=false
while [[ $# -gt 0 ]]; do
  case $1 in
    -y|--yes) SKIP_CONFIRM=true; shift ;;
    -h|--help) print_help; exit 0 ;;
    *) echo "Unknown option: $1"; echo "Use --help for usage."; exit 1 ;;
  esac
done

echo ""
echo -e "${CYAN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║${NC}  ${WHITE}Solana Fiat Rails Skill${NC}                          ${CYAN}║${NC}"
echo -e "${CYAN}║${NC}  ${YELLOW}USDC/USDG → NGN (Nigeria) & BRL (Brazil)${NC}        ${CYAN}║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "Installing to: ${CYAN}$INSTALL_PATH${NC}"
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
  read -p "Proceed? [Y/n] " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Nn]$ ]]; then
    echo -e "${YELLOW}Installation cancelled.${NC}"
    echo -e "For custom options: ${CYAN}./install-custom.sh${NC}"
    exit 0
  fi
fi

mkdir -p "$SKILLS_DIR"
mkdir -p "$HOME/.claude"

echo -e "${CYAN}[1/3]${NC} Installing skill files..."
if [ -d "$INSTALL_PATH" ]; then
  echo -e "  ${YELLOW}→${NC} Removing existing installation"
  rm -rf "$INSTALL_PATH"
fi
mkdir -p "$INSTALL_PATH"

for item in "$SOURCE_DIR"/*; do
  cp -r "$item" "$INSTALL_PATH/"
done

# Also copy agents and commands
if [ -d "$SCRIPT_DIR/agents" ]; then
  cp -r "$SCRIPT_DIR/agents" "$INSTALL_PATH/"
fi
if [ -d "$SCRIPT_DIR/commands" ]; then
  cp -r "$SCRIPT_DIR/commands" "$INSTALL_PATH/"
fi

echo -e "  ${GREEN}✓${NC} Installed to $INSTALL_PATH"

echo -e "${CYAN}[2/3]${NC} Installing CLAUDE.md..."
if [ -f "$CLAUDE_MD_PATH" ]; then
  echo -e "  ${YELLOW}→${NC} Backing up existing CLAUDE.md to CLAUDE.md.backup"
  cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
fi
cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
echo -e "  ${GREEN}✓${NC} Installed to $CLAUDE_MD_PATH"

echo -e "${CYAN}[3/3]${NC} Verifying installation..."
REQUIRED_FILES=(
  "SKILL.md"
  "nigeria-rails.md"
  "brazil-pix.md"
  "reconciliation-patterns.md"
  "kyc-compliance-notes.md"
  "onramp-vs-offramp-architecture.md"
  "resources.md"
)

ALL_GOOD=true
for f in "${REQUIRED_FILES[@]}"; do
  if [ ! -f "$INSTALL_PATH/$f" ]; then
    echo -e "  ${RED}✗${NC} Missing: $f"
    ALL_GOOD=false
  fi
done

if [ "$ALL_GOOD" = true ]; then
  echo -e "  ${GREEN}✓${NC} All skill files present"
fi

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║${NC}  ${WHITE}Installation complete!${NC}                           ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${WHITE}Try asking Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"Set up Monnify disbursements for NGN vendor payouts\""
echo -e "  ${BLUE}•${NC} \"Write a PIX dynamic QR integration with Gerencianet\""
echo -e "  ${BLUE}•${NC} \"My webhook isn't verifying — what's wrong?\""
echo -e "  ${BLUE}•${NC} /reconcile-check"
echo ""
echo -e "${YELLOW}Maintained by Superteam Brazil${NC}"
echo ""
