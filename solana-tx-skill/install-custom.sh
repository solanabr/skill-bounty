#!/bin/bash
# Solana Transaction Reliability Skill - Custom Installer
# Lets you choose location, skip the core skill, or skip CLAUDE.md.

set -e
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; RED='\033[0;31m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

SKILLS_DIR="$HOME/.claude/skills"
INSTALL_CORE=true
INSTALL_CLAUDE_MD=true

print_help() {
    echo "Solana Transaction Reliability Skill - Custom Installer"
    echo ""
    echo "Usage: ./install-custom.sh [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  --skills-dir <path>   Target skills dir (default: ~/.claude/skills)"
    echo "  --no-core             Do not install solana-dev-skill (assume present)"
    echo "  --no-claude-md        Do not copy CLAUDE.md"
    echo "  -h, --help            Show this help"
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --skills-dir) SKILLS_DIR="$2"; shift 2 ;;
        --no-core) INSTALL_CORE=false; shift ;;
        --no-claude-md) INSTALL_CLAUDE_MD=false; shift ;;
        -h|--help) print_help; exit 0 ;;
        *) echo "Unknown option: $1"; print_help; exit 1 ;;
    esac
done

TX_SKILL_PATH="$SKILLS_DIR/solana-tx"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
CLAUDE_MD_PATH="$(dirname "$SKILLS_DIR")/CLAUDE.md"

echo -e "${CYAN}Custom install${NC} → $SKILLS_DIR"
mkdir -p "$SKILLS_DIR"

if [ "$INSTALL_CORE" = true ]; then
    echo -e "${CYAN}[core]${NC} solana-dev-skill..."
    [ -d "$CORE_SKILL_PATH" ] && rm -rf "$CORE_SKILL_PATH"
    temp_dir=$(mktemp -d)
    if git clone --depth 1 --quiet https://github.com/solana-foundation/solana-dev-skill.git "$temp_dir" 2>/dev/null; then
        if [ -d "$temp_dir/skill" ]; then cp -r "$temp_dir/skill" "$CORE_SKILL_PATH"; else cp -r "$temp_dir" "$CORE_SKILL_PATH"; fi
        rm -rf "$temp_dir"; echo -e "  ${GREEN}✓${NC} $CORE_SKILL_PATH"
    else
        rm -rf "$temp_dir"; echo -e "  ${RED}✗${NC} clone failed — install manually"
    fi
else
    echo -e "${YELLOW}[core]${NC} skipped (--no-core)"
fi

echo -e "${CYAN}[addon]${NC} solana-tx-skill..."
[ -d "$TX_SKILL_PATH" ] && rm -rf "$TX_SKILL_PATH"
mkdir -p "$TX_SKILL_PATH"
for item in "$SOURCE_DIR"/*; do
    base=$(basename "$item"); [ "$base" = "solana-dev-skill" ] && continue
    cp -r "$item" "$TX_SKILL_PATH/"
done
for extra in agents commands rules; do
    [ -d "$SCRIPT_DIR/$extra" ] && cp -r "$SCRIPT_DIR/$extra" "$TX_SKILL_PATH/"
done
echo -e "  ${GREEN}✓${NC} $TX_SKILL_PATH"

if [ "$INSTALL_CLAUDE_MD" = true ]; then
    echo -e "${CYAN}[CLAUDE.md]${NC}..."
    [ -f "$CLAUDE_MD_PATH" ] && cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
    cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
    echo -e "  ${GREEN}✓${NC} $CLAUDE_MD_PATH"
else
    echo -e "${YELLOW}[CLAUDE.md]${NC} skipped (--no-claude-md)"
fi

echo -e "${GREEN}Done.${NC}"
