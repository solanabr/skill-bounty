#!/bin/bash

# Agent Accountability Skill - Standard Installer
# Installs with recommended Codex defaults. For custom options, use ./install-custom.sh

set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'
MAGENTA='\033[0;35m'; CYAN='\033[0;36m'; WHITE='\033[1;37m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"

CODEX_HOME_DIR="${CODEX_HOME:-$HOME/.codex}"
PLATFORM="codex"
SKILLS_DIR="$CODEX_HOME_DIR/skills"
SKILL_PATH="$SKILLS_DIR/agent-accountability"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

print_banner() {
    echo ""
    echo -e "${MAGENTA}╔═══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${MAGENTA}║${NC}   ${WHITE}Agent Accountability Skill for Codex / Claude Code${NC}          ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}Tamper-evident decision ledger + calibration scoring${NC}        ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${YELLOW}Superteam Brasil${NC}                                            ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}╚═══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

print_help() {
    echo "Agent Accountability Skill - Standard Installer"
    echo ""
    echo "Usage: ./install.sh [OPTIONS]"
    echo ""
    echo "Installs with recommended defaults:"
    echo "  - Location: \${CODEX_HOME:-~/.codex}/skills/"
    echo "  - Installs both solana-dev (core) and agent-accountability skills"
    echo "  - Use --claude to install to ~/.claude/skills/ and copy CLAUDE.md"
    echo ""
    echo "Options:"
    echo "  --codex        Install to \${CODEX_HOME:-~/.codex}/skills/ (default)"
    echo "  --claude       Install to ~/.claude/skills/ and copy CLAUDE.md"
    echo "  -y, --yes      Skip confirmation prompt"
    echo "  -h, --help     Show this help"
    echo ""
    echo "For custom installation options, use: ./install-custom.sh"
}

SKIP_CONFIRM=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --codex)
            PLATFORM="codex"
            SKILLS_DIR="$CODEX_HOME_DIR/skills"
            SKILL_PATH="$SKILLS_DIR/agent-accountability"
            CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
            shift
            ;;
        --claude)
            PLATFORM="claude"
            SKILLS_DIR="$HOME/.claude/skills"
            SKILL_PATH="$SKILLS_DIR/agent-accountability"
            CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
            shift
            ;;
        -y|--yes) SKIP_CONFIRM=true; shift ;;
        -h|--help) print_help; exit 0 ;;
        *) echo "Unknown option: $1"; echo "Use --help for usage information"; exit 1 ;;
    esac
done

print_banner

echo -e "${WHITE}Standard Installation${NC}"
echo -e "This will install:"
echo -e "  ${BLUE}•${NC} agent-accountability → ${CYAN}$SKILL_PATH${NC}"
echo -e "  ${BLUE}•${NC} solana-dev (core)    → ${CYAN}$CORE_SKILL_PATH${NC}"
if [ "$PLATFORM" = "claude" ]; then
    echo -e "  ${BLUE}•${NC} CLAUDE.md            → ${CYAN}$CLAUDE_MD_PATH${NC}"
fi
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
    read -p "Proceed with installation? [Y/n] " -n 1 -r; echo
    if [[ $REPLY =~ ^[Nn]$ ]]; then
        echo -e "${YELLOW}Installation cancelled${NC}"
        echo -e "For custom options, run: ${CYAN}./install-custom.sh${NC}"
        exit 0
    fi
fi

mkdir -p "$SKILLS_DIR"

# [1/3] core skill (solana-dev)
echo -e "${CYAN}[1/3]${NC} Installing solana-dev (core)..."
if [ -d "$CORE_SKILL_PATH" ]; then
    echo -e "  ${YELLOW}→${NC} Removing existing installation"; rm -rf "$CORE_SKILL_PATH"
fi
temp_dir=$(mktemp -d)
if git clone --depth 1 --quiet https://github.com/solana-foundation/solana-dev-skill.git "$temp_dir" 2>/dev/null; then
    cp -r "$temp_dir/skill" "$CORE_SKILL_PATH"; rm -rf "$temp_dir"
    echo -e "  ${GREEN}✓${NC} Installed to $CORE_SKILL_PATH"
else
    rm -rf "$temp_dir"
    echo -e "  ${RED}✗${NC} Failed to clone solana-dev-skill"
    echo -e "  ${YELLOW}→${NC} Install manually: https://github.com/solana-foundation/solana-dev-skill"
fi

# [2/3] this skill
echo -e "${CYAN}[2/3]${NC} Installing agent-accountability..."
if [ -d "$SKILL_PATH" ]; then
    echo -e "  ${YELLOW}→${NC} Removing existing installation"; rm -rf "$SKILL_PATH"
fi
mkdir -p "$SKILL_PATH"
for item in "$SOURCE_DIR"/*; do
    cp -r "$item" "$SKILL_PATH/"
done
echo -e "  ${GREEN}✓${NC} Installed to $SKILL_PATH"

if [ "$PLATFORM" = "claude" ]; then
    # [3/3] CLAUDE.md
    echo -e "${CYAN}[3/3]${NC} Installing CLAUDE.md..."
    mkdir -p "$HOME/.claude"
    if [ -f "$CLAUDE_MD_PATH" ]; then
        echo -e "  ${YELLOW}→${NC} Backing up existing CLAUDE.md"; cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
    fi
    cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
    echo -e "  ${GREEN}✓${NC} Installed to $CLAUDE_MD_PATH"
else
    echo -e "${CYAN}[3/3]${NC} Codex install selected; skipping CLAUDE.md"
fi

echo ""
echo -e "${GREEN}Installation Complete!${NC}"
echo -e "${CYAN}Try asking Codex or Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"Give my trading agent a tamper-evident decision log\""
echo -e "  ${BLUE}•${NC} \"Score my agent's calibration against the market\""
echo -e "  ${BLUE}•${NC} \"Anchor my agent's decision ledger on devnet\""
echo ""
echo -e "${YELLOW}Powered by Superteam Brasil${NC}"
