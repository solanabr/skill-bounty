#!/bin/bash

# Agent Accountability Skill - Custom Installer
# Usage: ./install-custom.sh [--project | --claude | --path <path>]

set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'
MAGENTA='\033[0;35m'; CYAN='\033[0;36m'; WHITE='\033[1;37m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="agent-accountability"
CORE_SKILL_NAME="solana-dev"
SOURCE_DIR="$SCRIPT_DIR/skill"

CODEX_HOME_DIR="${CODEX_HOME:-$HOME/.codex}"
CODEX_SKILLS_DIR="$CODEX_HOME_DIR/skills"
CLAUDE_SKILLS_DIR="$HOME/.claude/skills"
CODEX_PROJECT_SKILLS_DIR=".codex/skills"
CLAUDE_PROJECT_SKILLS_DIR=".claude/skills"

INSTALL_BASE=""
SKILL_INSTALL_PATH=""
CORE_INSTALL_PATH=""
CORE_SKILL_FOUND=""
CORE_SKILL_LOCATION=""

print_banner() {
    echo ""
    echo -e "${MAGENTA}╔═══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${MAGENTA}║${NC}   ${WHITE}Agent Accountability Skill for Codex / Claude Code${NC}          ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${YELLOW}Superteam Brasil${NC}                                            ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}╚═══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

print_help() {
    echo "Agent Accountability Skill - Custom Installer"
    echo ""
    echo "Usage: ./install-custom.sh [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  --codex          Install to \${CODEX_HOME:-~/.codex}/skills/ (default)"
    echo "  --claude         Install to ~/.claude/skills/"
    echo "  --project        Install to current project (.codex/skills/)"
    echo "  --claude-project Install to current project (.claude/skills/)"
    echo "  --path PATH      Install to custom path"
    echo "  -h, --help       Show this help message"
    echo ""
    echo "The installer will:"
    echo "  1. Check if solana-dev (core) is already installed"
    echo "  2. If not found, offer to install it"
    echo "  3. Install the agent-accountability addon"
}

find_core_skill() {
    local locations=(
        "$CODEX_SKILLS_DIR/$CORE_SKILL_NAME"
        "$CLAUDE_SKILLS_DIR/$CORE_SKILL_NAME"
        "$CODEX_PROJECT_SKILLS_DIR/$CORE_SKILL_NAME"
        "$CLAUDE_PROJECT_SKILLS_DIR/$CORE_SKILL_NAME"
        "$HOME/.claude/$CORE_SKILL_NAME"
    )
    for loc in "${locations[@]}"; do
        if [ -d "$loc" ] && [ -f "$loc/SKILL.md" ]; then
            CORE_SKILL_FOUND="true"; CORE_SKILL_LOCATION="$loc"; return 0
        fi
    done
    CORE_SKILL_FOUND="false"; return 1
}

prompt_install_location() {
    echo -e "${CYAN}Select Installation Location${NC}"
    echo -e "  ${WHITE}[1]${NC} ${GREEN}Codex personal${NC} (\${CODEX_HOME:-~/.codex}/skills/) — available to Codex"
    echo -e "  ${WHITE}[2]${NC} ${GREEN}Claude personal${NC} (~/.claude/skills/) — available to Claude Code"
    echo -e "  ${WHITE}[3]${NC} ${GREEN}Codex project${NC} (./.codex/skills/) — only this project"
    echo -e "  ${WHITE}[4]${NC} ${RED}Cancel${NC}"
    read -p "Select option [1-4]: " choice
    case $choice in
        1) INSTALL_BASE="$CODEX_SKILLS_DIR" ;;
        2) INSTALL_BASE="$CLAUDE_SKILLS_DIR" ;;
        3) INSTALL_BASE="$CODEX_PROJECT_SKILLS_DIR" ;;
        4) echo -e "${YELLOW}Installation cancelled${NC}"; exit 0 ;;
        *) echo -e "${RED}Invalid option. Cancelled${NC}"; exit 1 ;;
    esac
    SKILL_INSTALL_PATH="$INSTALL_BASE/$SKILL_NAME"
    CORE_INSTALL_PATH="$INSTALL_BASE/$CORE_SKILL_NAME"
}

install_core_skill() {
    echo -e "${CYAN}━━━ Installing solana-dev (core) ━━━${NC}"
    mkdir -p "$CORE_INSTALL_PATH"
    local temp_dir=$(mktemp -d)
    if git clone --depth 1 https://github.com/solana-foundation/solana-dev-skill.git "$temp_dir" 2>/dev/null; then
        cp -r "$temp_dir/skill/"* "$CORE_INSTALL_PATH/"; rm -rf "$temp_dir"
        echo -e "${GREEN}✓${NC} Installed solana-dev to: $CORE_INSTALL_PATH"
        CORE_SKILL_FOUND="true"; CORE_SKILL_LOCATION="$CORE_INSTALL_PATH"
    else
        rm -rf "$temp_dir"
        echo -e "${RED}Error:${NC} Failed to clone solana-dev-skill"
        echo -e "  git clone https://github.com/solana-foundation/solana-dev-skill"
        echo -e "  cp -r solana-dev-skill/skill/* $CORE_INSTALL_PATH/"
        return 1
    fi
}

prompt_install_core_skill() {
    echo -e "  ${YELLOW}solana-dev (core)${NC} was not found. The accountability skill depends on it for"
    echo -e "  program development, frontend, testing, and program security."
    echo -e "  ${WHITE}[1]${NC} ${GREEN}Install both${NC} (solana-dev + agent-accountability)"
    echo -e "  ${WHITE}[2]${NC} ${YELLOW}Install accountability only${NC} (I'll install core separately)"
    echo -e "  ${WHITE}[3]${NC} ${RED}Cancel${NC}"
    read -p "Select option [1-3]: " choice
    case $choice in
        1) install_core_skill ;;
        2) echo -e "${YELLOW}Warning:${NC} core delegations will be broken until solana-dev is installed at ${BLUE}$CORE_INSTALL_PATH${NC}" ;;
        3) echo -e "${YELLOW}Installation cancelled${NC}"; exit 0 ;;
        *) echo -e "${RED}Invalid option. Cancelled${NC}"; exit 1 ;;
    esac
}

install_skill() {
    echo -e "${CYAN}━━━ Installing agent-accountability ━━━${NC}"
    if [ ! -d "$SOURCE_DIR" ]; then echo -e "${RED}Error:${NC} '$SOURCE_DIR' not found"; exit 1; fi
    if [ -d "$SKILL_INSTALL_PATH" ]; then
        read -p "'$SKILL_INSTALL_PATH' exists. Overwrite? (y/N) " -n 1 -r; echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then echo -e "${YELLOW}Skipping${NC}"; return 0; fi
        rm -rf "$SKILL_INSTALL_PATH"
    fi
    mkdir -p "$SKILL_INSTALL_PATH"
    for item in "$SOURCE_DIR"/*; do
        cp -r "$item" "$SKILL_INSTALL_PATH/"
    done
    echo -e "${GREEN}✓${NC} Installed to: $SKILL_INSTALL_PATH"
}

install_claude_md() {
    local src="$SCRIPT_DIR/CLAUDE.md"
    echo -e "${CYAN}━━━ CLAUDE.md ━━━${NC}"
    echo -e "  ${WHITE}[1]${NC} current directory (.)   ${WHITE}[2]${NC} home (~/.claude/)   ${WHITE}[3]${NC} skip"
    read -p "Select option [1-3]: " c
    case $c in
        1) cp "$src" "./CLAUDE.md"; echo -e "${GREEN}✓${NC} Copied to ./CLAUDE.md" ;;
        2) mkdir -p "$HOME/.claude"; cp "$src" "$HOME/.claude/CLAUDE.md"; echo -e "${GREEN}✓${NC} Copied to ~/.claude/" ;;
        *) echo -e "${YELLOW}Skipping CLAUDE.md${NC}" ;;
    esac
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --codex) INSTALL_BASE="$CODEX_SKILLS_DIR"; shift ;;
        --claude) INSTALL_BASE="$CLAUDE_SKILLS_DIR"; shift ;;
        --project) INSTALL_BASE="$CODEX_PROJECT_SKILLS_DIR"; shift ;;
        --claude-project) INSTALL_BASE="$CLAUDE_PROJECT_SKILLS_DIR"; shift ;;
        --path) INSTALL_BASE="$2"; shift 2 ;;
        -h|--help) print_help; exit 0 ;;
        *) echo "Unknown option: $1"; echo "Use --help for usage information"; exit 1 ;;
    esac
done

print_banner

if [ ! -f "$SOURCE_DIR/SKILL.md" ]; then echo -e "${RED}Error:${NC} SKILL.md not found in '$SOURCE_DIR'"; exit 1; fi

if [ -z "$INSTALL_BASE" ]; then
    prompt_install_location
else
    SKILL_INSTALL_PATH="$INSTALL_BASE/$SKILL_NAME"
    CORE_INSTALL_PATH="$INSTALL_BASE/$CORE_SKILL_NAME"
fi

echo -e "${CYAN}Checking for existing solana-dev (core)...${NC}"
if find_core_skill; then
    echo -e "${GREEN}✓${NC} Found at: ${BLUE}$CORE_SKILL_LOCATION${NC}"
else
    echo -e "${YELLOW}✗${NC} solana-dev not found"
    prompt_install_core_skill
fi

install_skill
install_claude_md

echo ""
echo -e "${GREEN}Installation Complete!${NC}"
[ -d "$SKILL_INSTALL_PATH" ] && echo -e "${WHITE}Skill:${NC} $SKILL_INSTALL_PATH"
[ "$CORE_SKILL_FOUND" = "true" ] && echo -e "${WHITE}Core:${NC}  $CORE_SKILL_LOCATION"
echo ""
echo -e "${CYAN}Try asking Codex or Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"Give my agent a tamper-evident decision ledger and score its calibration\""
echo ""
echo -e "${YELLOW}Powered by Superteam Brasil${NC}"
