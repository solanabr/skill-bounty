#!/bin/bash
set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Variables
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"
SKILL_NAME="solana-wallet-ux"
DEFAULT_SKILLS_DIR="$HOME/.claude/skills"
PROJECT_SKILLS_DIR="$SCRIPT_DIR/.claude/skills"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

# Flags
ASSUME_YES=false
PROJECT_INSTALL=false
TARGET_DIR=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -y|--yes)
      ASSUME_YES=true
      shift
      ;;
    --project)
      PROJECT_INSTALL=true
      shift
      ;;
    -h|--help)
      echo "Usage: ./install.sh [OPTIONS] [TARGET_DIR]"
      echo ""
      echo "Options:"
      echo "  -y, --yes     Skip confirmation prompt"
      echo "  --project     Install to ./.claude/skills/ instead of ~/.claude/skills/"
      echo "  -h, --help    Show this help message"
      echo ""
      echo "Arguments:"
      echo "  TARGET_DIR    Optional install directory (overrides default/project)"
      exit 0
      ;;
    -*)
      echo "Unknown option: $1"
      echo "Use -h or --help for usage."
      exit 1
      ;;
    *)
      if [ -z "$TARGET_DIR" ]; then
        TARGET_DIR="$1"
        shift
      else
        echo "Unknown option: $1"
        echo "Use -h or --help for usage."
        exit 1
      fi
      ;;
  esac
done

# Determine install directory
if [ -n "$TARGET_DIR" ]; then
  SKILLS_DIR="$TARGET_DIR"
elif [ "$PROJECT_INSTALL" = true ]; then
  SKILLS_DIR="$PROJECT_SKILLS_DIR"
else
  SKILLS_DIR="$DEFAULT_SKILLS_DIR"
fi

SKILL_PATH="$SKILLS_DIR/$SKILL_NAME"

# Banner
echo ""
echo -e "${CYAN}"
echo "  ╔══════════════════════════════════════════════════╗"
echo "  ║     Solana Wallet UX Skill — Installer            ║"
echo "  ╚══════════════════════════════════════════════════╝"
echo -e "${NC}"
echo ""

# Verify source exists
if [ ! -d "$SOURCE_DIR" ]; then
  echo -e "${RED}Error: skill/ directory not found at $SOURCE_DIR${NC}"
  exit 1
fi

if [ ! -f "$SOURCE_DIR/SKILL.md" ]; then
  echo -e "${RED}Error: skill/SKILL.md not found${NC}"
  exit 1
fi

# Confirm installation
if [ "$ASSUME_YES" = false ]; then
  if [ -n "$TARGET_DIR" ]; then
    INSTALL_LOC="$TARGET_DIR"
  elif [ "$PROJECT_INSTALL" = true ]; then
    INSTALL_LOC="./.claude/skills/"
  else
    INSTALL_LOC="~/.claude/skills/"
  fi
  echo -e "Install to: ${BLUE}$INSTALL_LOC$SKILL_NAME/${NC}"
  read -p "Proceed? (y/N) " -n 1 -r
  echo ""
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Installation cancelled.${NC}"
    exit 0
  fi
fi

# Phase 1: Install skill files
echo -e "${BLUE}[1/2] Installing skill files...${NC}"

mkdir -p "$SKILLS_DIR"

# Remove existing skill if present
if [ -d "$SKILL_PATH" ]; then
  rm -rf "$SKILL_PATH"
fi

mkdir -p "$SKILL_PATH"

# Copy skill directory contents recursively
if [ -n "$(ls -A "$SOURCE_DIR" 2>/dev/null)" ]; then
  cp -R "$SOURCE_DIR"/* "$SKILL_PATH/"
fi

# List installed files
INSTALLED_COUNT=$(find "$SKILL_PATH" -type f | wc -l)
echo -e "${GREEN}  Installed $INSTALLED_COUNT skill files to $SKILL_PATH${NC}"

# Phase 2: Install CLAUDE.md (optional, only for non-project installs)
if [ "$PROJECT_INSTALL" = false ] && [ -f "$SCRIPT_DIR/CLAUDE.md" ]; then
  echo -e "${BLUE}[2/2] Installing CLAUDE.md...${NC}"

  if [ -f "$CLAUDE_MD_PATH" ]; then
    cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
    echo -e "${YELLOW}  Backed up existing CLAUDE.md to CLAUDE.md.backup${NC}"
  fi

  cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
  echo -e "${GREEN}  Installed CLAUDE.md to $CLAUDE_MD_PATH${NC}"
else
  echo -e "${BLUE}[2/2] Skipping CLAUDE.md (project install or not found)${NC}"
fi

# Success
echo ""
echo -e "${GREEN}"
echo "  ╔══════════════════════════════════════════════════╗"
echo "  ║              Installation Complete!              ║"
echo "  ╠══════════════════════════════════════════════════╣"
echo "  ║                                                   ║"
echo "  ║  Skill:  solana-wallet-ux                         ║"
echo "  ║                                                   ║"
echo "  ║  Load in Claude Code by asking about:              ║"
echo "  ║  • Wallet connection UX                            ║"
echo "  ║  • Transaction preview before signing             ║"
echo "  ║  • Error recovery for Solana transactions          ║"
echo "  ║  • Priority fee display                            ║"
echo "  ║  • Mobile wallet deep links                        ║"
echo "  ║                                                   ║"
echo "  ╚══════════════════════════════════════════════════╝"
echo -e "${NC}"
echo ""
echo "  Installed to: $SKILL_PATH"
echo ""
