#!/bin/bash

# Solana Migration Skill - Standard Installer
# https://github.com/modest12345678/solana-migration-skill

set -e

# ── Colors ──────────────────────────────────────────────────────────────────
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

# ── Defaults ─────────────────────────────────────────────────────────────────
SKILLS_DIR="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
SKILL_PATH="$SKILLS_DIR/solana-migration"
CLAUDE_MD_PATH="$HOME/.claude/CLAUDE.md"

# ── Banner ───────────────────────────────────────────────────────────────────
print_banner() {
    echo ""
    echo -e "${MAGENTA}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${MAGENTA}║${NC}                                                              ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}███╗   ███╗██╗ ██████╗ ██████╗  █████╗ ████████╗███████╗${NC}  ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}████╗ ████║██║██╔════╝ ██╔══██╗██╔══██╗╚══██╔══╝██╔════╝${NC}  ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██╔████╔██║██║██║  ███╗██████╔╝███████║   ██║   █████╗${NC}    ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██║╚██╔╝██║██║██║   ██║██╔══██╗██╔══██║   ██║   ██╔══╝${NC}    ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}██║ ╚═╝ ██║██║╚██████╔╝██║  ██║██║  ██║   ██║   ███████╗${NC}  ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}   ${CYAN}╚═╝     ╚═╝╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝${NC}  ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}                                                              ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}          ${YELLOW}Solana Program Migration Skill for Claude Code${NC}        ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}║${NC}                                                              ${MAGENTA}║${NC}"
    echo -e "${MAGENTA}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# ── Helpers ───────────────────────────────────────────────────────────────────
info()    { echo -e "${BLUE}ℹ${NC}  $1"; }
success() { echo -e "${GREEN}✅${NC} $1"; }
warn()    { echo -e "${YELLOW}⚠${NC}  $1"; }
error()   { echo -e "${RED}❌${NC} $1"; exit 1; }

# ── Check source ─────────────────────────────────────────────────────────────
check_source() {
    if [ ! -d "$SOURCE_DIR" ]; then
        error "skill/ directory not found at $SOURCE_DIR. Run this script from the repo root."
    fi
    if [ ! -f "$SOURCE_DIR/SKILL.md" ]; then
        error "skill/SKILL.md not found. Repository may be incomplete."
    fi
}

# ── Install ───────────────────────────────────────────────────────────────────
install_skill() {
    # Handle existing installation
    if [ -d "$SKILL_PATH" ]; then
        warn "Existing installation found at $SKILL_PATH"
        echo -n "   Overwrite? [y/N] "
        read -r response
        if [[ ! "$response" =~ ^[Yy]$ ]]; then
            info "Installation cancelled."
            exit 0
        fi
        rm -rf "$SKILL_PATH"
    fi

    info "Creating skills directory..."
    mkdir -p "$SKILL_PATH"

    info "Copying skill files..."
    cp -r "$SOURCE_DIR"/* "$SKILL_PATH/"

    success "Skill files installed to $SKILL_PATH"
}

# ── Wire up CLAUDE.md ─────────────────────────────────────────────────────────
wire_claude_md() {
    local skill_ref="@~/.claude/skills/solana-migration/SKILL.md"

    if [ -f "$CLAUDE_MD_PATH" ]; then
        if grep -q "solana-migration" "$CLAUDE_MD_PATH" 2>/dev/null; then
            info "CLAUDE.md already references this skill — skipping."
        else
            echo "" >> "$CLAUDE_MD_PATH"
            echo "# Solana Migration Skill" >> "$CLAUDE_MD_PATH"
            echo "$skill_ref" >> "$CLAUDE_MD_PATH"
            success "Added skill reference to $CLAUDE_MD_PATH"
        fi
    else
        warn "No CLAUDE.md found at $CLAUDE_MD_PATH"
        info "Manually add the following line to your CLAUDE.md:"
        echo ""
        echo -e "   ${CYAN}$skill_ref${NC}"
        echo ""
    fi
}

# ── Post-install summary ──────────────────────────────────────────────────────
print_summary() {
    echo ""
    echo -e "${MAGENTA}─────────────────────────────────────────────────────────────────${NC}"
    echo -e "${GREEN}  Installation complete!${NC}"
    echo -e "${MAGENTA}─────────────────────────────────────────────────────────────────${NC}"
    echo ""
    echo -e "  ${WHITE}Skill location:${NC}  $SKILL_PATH"
    echo ""
    echo -e "  ${WHITE}Try asking Claude:${NC}"
    echo ""
    echo -e "  ${CYAN}\"Here are my old and new IDLs. What accounts need realloc?\"${NC}"
    echo -e "  ${CYAN}\"Generate an eager migration script for ~50k accounts.\"${NC}"
    echo -e "  ${CYAN}\"Show me a lazy migration pattern with a version field.\"${NC}"
    echo -e "  ${CYAN}\"Audit my upgrade authority setup before mainnet deploy.\"${NC}"
    echo ""
    echo -e "${MAGENTA}─────────────────────────────────────────────────────────────────${NC}"
    echo ""
}

# ── Main ──────────────────────────────────────────────────────────────────────
print_banner
check_source
install_skill
wire_claude_md
print_summary
