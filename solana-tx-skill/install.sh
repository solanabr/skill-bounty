#!/bin/bash
# Solana Transaction Reliability Skill - Standard Installer
# Installs with recommended defaults. For custom options, use ./install-custom.sh

set -e

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'
CYAN='\033[0;36m'; RED='\033[0;31m'; WHITE='\033[1;37m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

SKILLS_DIR="$HOME/.claude/skills"
TX_SKILL_PATH="$SKILLS_DIR/solana-tx"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

print_banner() {
    echo ""
    echo -e "${CYAN}  solana-tx-skill${NC}  ${WHITE}— Reliable Solana transaction landing${NC}"
    echo -e "  ${BLUE}compute budget · priority fees · send/confirm/retry · Jito${NC}"
    echo ""
}

print_help() {
    echo "Solana Transaction Reliability Skill - Standard Installer"
    echo ""
    echo "Usage: ./install.sh [OPTIONS]"
    echo ""
    echo "Installs with recommended defaults:"
    echo "  - Location: ~/.claude/skills/"
    echo "  - Installs both solana-dev (core) and solana-tx (this addon)"
    echo "  - Copies CLAUDE.md to ~/.claude/"
    echo ""
    echo "Options:"
    echo "  -y, --yes    Skip confirmation prompt"
    echo "  -h, --help   Show this help"
    echo ""
    echo "For custom installation options, use: ./install-custom.sh"
}

SKIP_CONFIRM=false
while [[ $# -gt 0 ]]; do
    case $1 in
        -y|--yes) SKIP_CONFIRM=true; shift ;;
        -h|--help) print_help; exit 0 ;;
        *) echo "Unknown option: $1"; echo "Use --help"; exit 1 ;;
    esac
done

print_banner
echo -e "${WHITE}Standard Installation${NC}"
echo -e "  ${BLUE}•${NC} solana-tx-skill   → ${CYAN}$TX_SKILL_PATH${NC}"
echo -e "  ${BLUE}•${NC} solana-dev-skill  → ${CYAN}$CORE_SKILL_PATH${NC}  (core dependency)"
echo -e "  ${BLUE}•${NC} CLAUDE.md         → ${CYAN}$CLAUDE_MD_PATH${NC}"
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
    read -p "Proceed with installation? [Y/n] " -n 1 -r; echo
    if [[ $REPLY =~ ^[Nn]$ ]]; then
        echo -e "${YELLOW}Installation cancelled${NC}"
        echo -e "For custom options, run: ${CYAN}./install-custom.sh${NC}"; exit 0
    fi
fi
echo ""

mkdir -p "$SKILLS_DIR" "$HOME/.claude"

# [1/3] Core skill (solana-dev) — the skill this addon extends
echo -e "${CYAN}[1/3]${NC} Installing solana-dev-skill (core)..."
if [ -d "$CORE_SKILL_PATH" ]; then
    echo -e "  ${YELLOW}→${NC} Removing existing installation"; rm -rf "$CORE_SKILL_PATH"
fi
temp_dir=$(mktemp -d)
if git clone --depth 1 --quiet https://github.com/solana-foundation/solana-dev-skill.git "$temp_dir" 2>/dev/null; then
    if [ -d "$temp_dir/skill" ]; then cp -r "$temp_dir/skill" "$CORE_SKILL_PATH"; else cp -r "$temp_dir" "$CORE_SKILL_PATH"; fi
    rm -rf "$temp_dir"
    echo -e "  ${GREEN}✓${NC} Installed to $CORE_SKILL_PATH"
else
    rm -rf "$temp_dir"
    echo -e "  ${RED}✗${NC} Failed to clone solana-dev-skill"
    echo -e "  ${YELLOW}→${NC} Install manually: https://github.com/solana-foundation/solana-dev-skill"
fi

# [2/3] This addon (solana-tx)
echo -e "${CYAN}[2/3]${NC} Installing solana-tx-skill..."
if [ -d "$TX_SKILL_PATH" ]; then
    echo -e "  ${YELLOW}→${NC} Removing existing installation"; rm -rf "$TX_SKILL_PATH"
fi
mkdir -p "$TX_SKILL_PATH"
for item in "$SOURCE_DIR"/*; do
    base=$(basename "$item")
    [ "$base" = "solana-dev-skill" ] && continue
    cp -r "$item" "$TX_SKILL_PATH/"
done
# Bundle agents/commands/rules alongside the skill for discovery
for extra in agents commands rules; do
    [ -d "$SCRIPT_DIR/$extra" ] && cp -r "$SCRIPT_DIR/$extra" "$TX_SKILL_PATH/"
done
echo -e "  ${GREEN}✓${NC} Installed to $TX_SKILL_PATH"

# [3/3] CLAUDE.md
echo -e "${CYAN}[3/3]${NC} Installing CLAUDE.md..."
if [ -f "$CLAUDE_MD_PATH" ]; then
    echo -e "  ${YELLOW}→${NC} Backing up existing CLAUDE.md"; cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
fi
cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
echo -e "  ${GREEN}✓${NC} Installed to $CLAUDE_MD_PATH"

echo ""
echo -e "${GREEN}Installation complete.${NC}"
echo ""
echo -e "${CYAN}Try asking Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"My swaps keep dropping on mainnet — fix my send path\""
echo -e "  ${BLUE}•${NC} \"Set up a Jito bundle so this arb is atomic\""
echo -e "  ${BLUE}•${NC} \"Why didn't signature 5x... land?\"  (/diagnose-tx)"
echo -e "  ${BLUE}•${NC} \"Audit our transaction-sending code\"  (/audit-send-path)"
echo ""
