#!/bin/bash

# solana-ops-skill - Custom Installer
# Full control: choose install location, core skill handling, CLAUDE.md placement

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"
REPO_URL="https://github.com/SamuelOluwayomi/solana-ops-skill"
CORE_SKILL_URL="https://github.com/solana-foundation/solana-dev-skill.git"

print_banner() {
    echo ""
    echo -e "${MAGENTA}╔═══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${MAGENTA}║${NC}                                                               ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██████╗ ${GREEN}███████╗${YELLOW}███████╗${BLUE}██╗${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██╔══██╗${GREEN}██╔════╝${YELLOW}██╔════╝${BLUE}██║${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██║  ██║${GREEN}█████╗  ${YELLOW}█████╗  ${BLUE}██║${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██║  ██║${GREEN}██╔══╝  ${YELLOW}██╔══╝  ${BLUE}██║${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██████╔╝${GREEN}███████╗${YELLOW}██║     ${BLUE}██║${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}╚═════╝ ${GREEN}╚══════╝${YELLOW}╚═╝     ${BLUE}╚═╝${NC}                                 ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}                                                               ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${WHITE}Responsible DeFi Skill${NC}  —  ${CYAN}Custom Installer${NC}               ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}                                                               ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${GREEN}▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄${NC}      ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${YELLOW}              Superteam Brasil${NC}                             ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${GREEN}▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀${NC}      ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}                                                               ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}╚═══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# ─── Utility ────────────────────────────────────────────────────────────────

ask() {
    # ask <prompt> <default>
    local prompt="$1"
    local default="$2"
    echo -ne "${WHITE}${prompt}${NC} [${CYAN}${default}${NC}]: "
    read -r answer
    echo "${answer:-$default}"
}

confirm() {
    # confirm <prompt>  → returns 0 (yes) or 1 (no)
    echo -ne "${WHITE}$1${NC} ${CYAN}[Y/n]${NC}: "
    read -r -n 1 answer
    echo
    [[ ! "$answer" =~ ^[Nn]$ ]]
}

step() {
    echo ""
    echo -e "${MAGENTA}──────────────────────────────────────────────${NC}"
    echo -e "${WHITE}$1${NC}"
    echo -e "${MAGENTA}──────────────────────────────────────────────${NC}"
}

ok()   { echo -e "  ${GREEN}✓${NC} $1"; }
warn() { echo -e "  ${YELLOW}→${NC} $1"; }
fail() { echo -e "  ${RED}✗${NC} $1"; }

# ─── Step 1: Install Location ───────────────────────────────────────────────

print_banner

step "Step 1/4 — Install Location"
echo ""
echo -e "  ${BLUE}1)${NC} Personal   ${CYAN}~/.claude/skills/${NC}   (all projects)"
echo -e "  ${BLUE}2)${NC} Project    ${CYAN}./.claude/skills/${NC}   (this project only)"
echo -e "  ${BLUE}3)${NC} Custom     Enter your own path"
echo ""
echo -ne "${WHITE}Choose location${NC} [${CYAN}1${NC}]: "
read -r loc_choice
loc_choice="${loc_choice:-1}"

case "$loc_choice" in
    1)
        SKILLS_DIR="$HOME/.claude/skills"
        ;;
    2)
        SKILLS_DIR="$(pwd)/.claude/skills"
        ;;
    3)
        SKILLS_DIR=$(ask "Enter skills directory path" "$HOME/.claude/skills")
        ;;
    *)
        warn "Invalid choice, using default: ~/.claude/skills/"
        SKILLS_DIR="$HOME/.claude/skills"
        ;;
esac

DEFI_SKILL_PATH="$SKILLS_DIR/responsible-defi"
CORE_SKILL_PATH="$SKILLS_DIR/solana-dev"
echo ""
ok "solana-ops-skill → $DEFI_SKILL_PATH"
ok "solana-dev-skill       → $CORE_SKILL_PATH"

# ─── Step 2: Core Skill (solana-dev-skill) ──────────────────────────────────

step "Step 2/4 — solana-dev-skill (Core Dependency)"

INSTALL_CORE=true

if [ -d "$CORE_SKILL_PATH" ]; then
    echo -e "  ${GREEN}Found existing solana-dev-skill${NC} at:"
    echo -e "  ${CYAN}$CORE_SKILL_PATH${NC}"
    echo ""
    if confirm "  Skip reinstalling it?"; then
        INSTALL_CORE=false
        ok "Keeping existing solana-dev-skill"
    else
        warn "Will reinstall solana-dev-skill"
    fi
else
    echo -e "  ${YELLOW}solana-dev-skill not found${NC} at $CORE_SKILL_PATH"
    echo ""
    if confirm "  Install solana-dev-skill (required dependency)?"; then
        INSTALL_CORE=true
    else
        INSTALL_CORE=false
        warn "Skipping core skill — solana-ops-skill references it but will work standalone"
    fi
fi

# ─── Step 3: CLAUDE.md Placement ────────────────────────────────────────────

step "Step 3/4 — CLAUDE.md Placement"
echo ""
echo -e "  ${BLUE}1)${NC} Global    ${CYAN}~/.claude/CLAUDE.md${NC}   (all projects)"
echo -e "  ${BLUE}2)${NC} Project   ${CYAN}./CLAUDE.md${NC}           (this directory)"
echo -e "  ${BLUE}3)${NC} Skip      Don't install CLAUDE.md"
echo ""
echo -ne "${WHITE}Choose placement${NC} [${CYAN}1${NC}]: "
read -r claude_choice
claude_choice="${claude_choice:-1}"

case "$claude_choice" in
    1)
        CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"
        INSTALL_CLAUDE=true
        ;;
    2)
        CLAUDE_MD_PATH="$(pwd)/CLAUDE.md"
        INSTALL_CLAUDE=true
        ;;
    3)
        INSTALL_CLAUDE=false
        warn "Skipping CLAUDE.md installation"
        ;;
    *)
        warn "Invalid choice, using global: ~/.claude/CLAUDE.md"
        CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"
        INSTALL_CLAUDE=true
        ;;
esac

if [ "$INSTALL_CLAUDE" = true ]; then
    ok "CLAUDE.md → $CLAUDE_MD_PATH"
fi

# ─── Step 4: Confirm & Execute ──────────────────────────────────────────────

step "Step 4/4 — Confirm Installation"
echo ""
echo -e "${WHITE}About to install:${NC}"
echo ""
[ "$INSTALL_CORE" = true ]   && echo -e "  ${GREEN}✓${NC} solana-dev-skill        → ${CYAN}$CORE_SKILL_PATH${NC}"
[ "$INSTALL_CORE" = false ]  && echo -e "  ${YELLOW}–${NC} solana-dev-skill        → skipped"
echo -e "  ${GREEN}✓${NC} solana-ops-skill  → ${CYAN}$DEFI_SKILL_PATH${NC}"
[ "$INSTALL_CLAUDE" = true ] && echo -e "  ${GREEN}✓${NC} CLAUDE.md               → ${CYAN}$CLAUDE_MD_PATH${NC}"
[ "$INSTALL_CLAUDE" = false ] && echo -e "  ${YELLOW}–${NC} CLAUDE.md               → skipped"
echo ""

if ! confirm "Proceed?"; then
    echo -e "${YELLOW}Installation cancelled.${NC}"
    exit 0
fi

echo ""

# ─── Execute ────────────────────────────────────────────────────────────────

mkdir -p "$SKILLS_DIR"
[ "$INSTALL_CLAUDE" = true ] && mkdir -p "$(dirname "$CLAUDE_MD_PATH")"

# Install core skill
if [ "$INSTALL_CORE" = true ]; then
    echo -e "${CYAN}Installing solana-dev-skill...${NC}"

    if [ -d "$CORE_SKILL_PATH" ]; then
        warn "Removing existing installation"
        rm -rf "$CORE_SKILL_PATH"
    fi

    temp_dir=$(mktemp -d)
    if git clone --depth 1 --quiet "$CORE_SKILL_URL" "$temp_dir" 2>/dev/null; then
        cp -r "$temp_dir/skill" "$CORE_SKILL_PATH"
        rm -rf "$temp_dir"
        ok "Installed to $CORE_SKILL_PATH"
    else
        rm -rf "$temp_dir"
        fail "Failed to clone solana-dev-skill"
        warn "Install manually: https://github.com/solana-foundation/solana-dev-skill"
    fi
fi

# Install responsible-defi skill
echo -e "${CYAN}Installing solana-ops-skill...${NC}"

if [ -d "$DEFI_SKILL_PATH" ]; then
    warn "Removing existing installation"
    rm -rf "$DEFI_SKILL_PATH"
fi

mkdir -p "$DEFI_SKILL_PATH"
cp -r "$SOURCE_DIR"/* "$DEFI_SKILL_PATH/"
ok "Installed to $DEFI_SKILL_PATH"

# Install CLAUDE.md
if [ "$INSTALL_CLAUDE" = true ]; then
    echo -e "${CYAN}Installing CLAUDE.md...${NC}"

    if [ -f "$CLAUDE_MD_PATH" ]; then
        warn "Backing up existing CLAUDE.md to CLAUDE.md.backup"
        cp "$CLAUDE_MD_PATH" "$CLAUDE_MD_PATH.backup"
    fi

    cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_PATH"
    ok "Installed to $CLAUDE_MD_PATH"
fi

# ─── Done ───────────────────────────────────────────────────────────────────

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║${NC}  ${WHITE}Installation Complete!${NC}                                       ${GREEN}║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${WHITE}What was installed:${NC}"
[ "$INSTALL_CORE" = true ]   && echo -e "  ${GREEN}✓${NC} solana-dev-skill        ${CYAN}$CORE_SKILL_PATH${NC}"
echo -e "  ${GREEN}✓${NC} solana-ops-skill  ${CYAN}$DEFI_SKILL_PATH${NC}"
[ "$INSTALL_CLAUDE" = true ] && echo -e "  ${GREEN}✓${NC} CLAUDE.md               ${CYAN}$CLAUDE_MD_PATH${NC}"
echo ""
echo -e "${CYAN}Try asking Claude:${NC}"
echo -e "  ${BLUE}•${NC} \"Run /defi-review on my protocol\""
echo -e "  ${BLUE}•${NC} \"Is my oracle integration safe for a lending protocol?\""
echo -e "  ${BLUE}•${NC} \"What admin key structure should I use before mainnet launch?\""
echo -e "  ${BLUE}•${NC} \"Review my pause mechanism for asymmetric access\""
echo -e "  ${BLUE}•${NC} \"How do I freeze my upgrade authority before launch?\""
echo ""
echo -e "${MAGENTA}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}  Source: ${CYAN}${REPO_URL}${NC}"
echo -e "${YELLOW}  Powered by Superteam Brasil${NC}"
echo -e "${MAGENTA}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
