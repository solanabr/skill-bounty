#!/bin/bash

# Solana Error Debug Skill - Installer
# Installs the skill into a solana-ai-kit project structure.

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

print_help() {
    echo "Solana Error Debug Skill - Installer"
    echo ""
    echo "Usage: ./install.sh [target-directory]"
    echo ""
    echo "Installs skill/ into .claude/skills/solana-error-debug/ within"
    echo "the given target directory (default: current directory)."
    echo ""
    echo "Expects .claude/skills/solana-dev/ to already exist (core dependency)."
    echo ""
    exit 0
}

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
    print_help
fi

# Resolve target directory
TARGET_DIR="${1:-.}"
SKILLS_DIR="$TARGET_DIR/.claude/skills"
ERROR_SKILL_PATH="$SKILLS_DIR/solana-error-debug"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"

echo ""
echo "Installing solana-error-debug-skill → $ERROR_SKILL_PATH"
echo ""

# Verify target is a solana-ai-kit project (has skills dir or can create one)
if [ ! -d "$TARGET_DIR/.claude" ]; then
    echo -e "${YELLOW}Warning: $TARGET_DIR/.claude does not exist. Creating.${NC}"
fi

# Check for required core skill dependency
if [ ! -d "$CORE_SKILL_PATH" ]; then
    echo -e "${YELLOW}Warning: solana-dev-skill not found at $CORE_SKILL_PATH${NC}"
    echo -e "${YELLOW}This skill requires solana-dev-skill for Anchor program references.${NC}"
    echo -e "${YELLOW}Install from: https://github.com/solana-foundation/solana-dev-skill${NC}"
    echo ""
fi

# Confirm
read -p "Proceed? [Y/n] " -n 1 -r
echo
if [[ $REPLY =~ ^[Nn]$ ]]; then
    echo -e "${YELLOW}Cancelled.${NC}"
    exit 0
fi

# Step 1: Create directories
echo ""
echo -e "${CYAN}[1/3]${NC} Creating directories..."
mkdir -p "$ERROR_SKILL_PATH"

# Step 2: Copy skill files
echo -e "${CYAN}[2/3]${NC} Copying skill files..."
cp -r "$SOURCE_DIR/"* "$ERROR_SKILL_PATH/"
echo -e "  ${GREEN}✓${NC} Installed to $ERROR_SKILL_PATH"

# Step 3: Print summary
echo -e "${CYAN}[3/3]${NC} Done."
echo ""
echo -e "${GREEN}Installation complete.${NC}"
echo ""
echo -e "Installed:"
echo -e "  ${GREEN}✓${NC} solana-error-debug-skill → ${CYAN}$ERROR_SKILL_PATH${NC}"
if [ -d "$CORE_SKILL_PATH" ]; then
    echo -e "  ${GREEN}✓${NC} solana-dev-skill detected at ${CYAN}$CORE_SKILL_PATH${NC}"
fi
echo ""
echo -e "Try asking Claude:"
echo -e "  • \"What does Custom(6004) mean?\""
echo -e "  • \"My transaction failed with ConstraintSeeds\""
echo -e "  • \"Catch Solana errors in my React component\""
echo ""
