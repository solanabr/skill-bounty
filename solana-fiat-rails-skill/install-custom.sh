#!/bin/bash

# Solana Fiat Rails Skill — Custom Installer
# Interactive installer with location and configuration options.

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

INSTALL_TYPE="personal"   # personal | project
CUSTOM_PATH=""
INSTALL_CLAUDE_MD=true

print_help() {
  echo "Solana Fiat Rails Skill — Custom Installer"
  echo ""
  echo "Usage: ./install-custom.sh [OPTIONS]"
  echo ""
  echo "Options:"
  echo "  --personal          Install to ~/.claude/skills/ (default)"
  echo "  --project           Install to ./.claude/skills/ (current project)"
  echo "  --path <dir>        Install to a custom directory"
  echo "  --no-claude-md      Skip installing CLAUDE.md"
  echo "  -h, --help          Show this help"
}

while [[ $# -gt 0 ]]; do
  case $1 in
    --personal) INSTALL_TYPE="personal"; shift ;;
    --project)  INSTALL_TYPE="project"; shift ;;
    --path)     CUSTOM_PATH="$2"; shift 2 ;;
    --no-claude-md) INSTALL_CLAUDE_MD=false; shift ;;
    -h|--help)  print_help; exit 0 ;;
    *) echo "Unknown option: $1"; echo "Use --help for usage."; exit 1 ;;
  esac
done

echo ""
echo -e "${CYAN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║${NC}  ${WHITE}Solana Fiat Rails Skill — Custom Install${NC}         ${CYAN}║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════╝${NC}"
echo ""

# Determine install path
if [ -n "$CUSTOM_PATH" ]; then
  BASE_DIR="$CUSTOM_PATH"
elif [ "$INSTALL_TYPE" = "project" ]; then
  BASE_DIR="$(pwd)/.claude/skills"
  echo -e "${YELLOW}Project-level install${NC}: ./.claude/skills/solana-fiat-rails/"
else
  BASE_DIR="$HOME/.claude/skills"
  echo -e "${BLUE}Personal install${NC}: ~/.claude/skills/solana-fiat-rails/"
fi

INSTALL_PATH="$BASE_DIR/solana-fiat-rails"

# If not specified via flags, ask interactively
if [[ $# -eq 0 ]] && [ -z "$CUSTOM_PATH" ]; then
  echo ""
  echo "Where would you like to install?"
  echo "  1) Personal  (~/.claude/skills/solana-fiat-rails/)"
  echo "  2) Project   (./.claude/skills/solana-fiat-rails/)"
  echo "  3) Custom path"
  echo ""
  read -p "Choice [1]: " -n 1 -r CHOICE
  echo ""

  case "${CHOICE:-1}" in
    2)
      INSTALL_PATH="$(pwd)/.claude/skills/solana-fiat-rails"
      echo -e "Installing to: ${CYAN}$INSTALL_PATH${NC}"
      ;;
    3)
      read -p "Enter path: " CUSTOM_INPUT
      INSTALL_PATH="$CUSTOM_INPUT/solana-fiat-rails"
      echo -e "Installing to: ${CYAN}$INSTALL_PATH${NC}"
      ;;
    *)
      echo -e "Installing to: ${CYAN}$INSTALL_PATH${NC}"
      ;;
  esac
fi

echo ""
echo -e "Install path: ${CYAN}$INSTALL_PATH${NC}"
echo -e "Install CLAUDE.md: ${CYAN}$INSTALL_CLAUDE_MD${NC}"
echo ""
read -p "Proceed? [Y/n] " -n 1 -r
echo
if [[ $REPLY =~ ^[Nn]$ ]]; then
  echo -e "${YELLOW}Installation cancelled.${NC}"
  exit 0
fi

echo ""

# Create and populate install dir
echo -e "${CYAN}[1/2]${NC} Installing skill files..."
if [ -d "$INSTALL_PATH" ]; then
  echo -e "  ${YELLOW}→${NC} Removing existing installation"
  rm -rf "$INSTALL_PATH"
fi
mkdir -p "$INSTALL_PATH"

for item in "$SOURCE_DIR"/*; do
  cp -r "$item" "$INSTALL_PATH/"
done

if [ -d "$SCRIPT_DIR/agents" ]; then
  cp -r "$SCRIPT_DIR/agents" "$INSTALL_PATH/"
fi
if [ -d "$SCRIPT_DIR/commands" ]; then
  cp -r "$SCRIPT_DIR/commands" "$INSTALL_PATH/"
fi

echo -e "  ${GREEN}✓${NC} Installed to $INSTALL_PATH"

# CLAUDE.md
if [ "$INSTALL_CLAUDE_MD" = true ]; then
  echo -e "${CYAN}[2/2]${NC} Installing CLAUDE.md..."
  if [ "$INSTALL_TYPE" = "project" ]; then
    TARGET_MD="$(pwd)/.claude/CLAUDE.md"
  else
    TARGET_MD="$HOME/.claude/CLAUDE.md"
  fi

  mkdir -p "$(dirname "$TARGET_MD")"
  if [ -f "$TARGET_MD" ]; then
    echo -e "  ${YELLOW}→${NC} Backing up existing CLAUDE.md"
    cp "$TARGET_MD" "$TARGET_MD.backup"
  fi
  cp "$SCRIPT_DIR/CLAUDE.md" "$TARGET_MD"
  echo -e "  ${GREEN}✓${NC} Installed to $TARGET_MD"
else
  echo -e "${CYAN}[2/2]${NC} Skipping CLAUDE.md (--no-claude-md)"
fi

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║${NC}  ${WHITE}Installation complete!${NC}                           ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${WHITE}Try asking Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"Set up Monnify bulk disbursements for NGN payouts\""
echo -e "  ${BLUE}•${NC} \"Integrate PIX with Gerencianet in TypeScript\""
echo -e "  ${BLUE}•${NC} /reconcile-check"
echo ""
echo -e "${YELLOW}Maintained by Superteam Brazil${NC}"
echo ""
