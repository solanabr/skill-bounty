#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="solana-tx-landing"

BOLD='\033[1m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RESET='\033[0m'

usage() {
  cat <<'EOF'
Usage: ./install-custom.sh

Interactive, menu-driven installer. For a quick, defaulted install, use ./install.sh instead.
EOF
}

[[ "${1:-}" == "-h" || "${1:-}" == "--help" ]] && { usage; exit 0; }

printf "${CYAN}${BOLD}solana-tx-landing - custom install${RESET}\n\n"

# ---- 1. location ----
echo "Where should this be installed?"
echo "  1) Personal  (~/.claude/)"
echo "  2) Project   (./.claude/)"
echo "  3) Custom path"
read -r -p "Choice [1]: " LOC_CHOICE
LOC_CHOICE="${LOC_CHOICE:-1}"

case "$LOC_CHOICE" in
  1) BASE_DIR="$HOME/.claude" ;;
  2) BASE_DIR="$(pwd)/.claude" ;;
  3)
    read -r -p "Enter custom base directory: " CUSTOM_DIR
    BASE_DIR="$CUSTOM_DIR/.claude"
    ;;
  *) echo "Invalid choice"; exit 1 ;;
esac

SKILLS_DEST="$BASE_DIR/skills/$SKILL_NAME"
AGENTS_DEST="$BASE_DIR/agents"
COMMANDS_DEST="$BASE_DIR/commands"
RULES_DEST="$BASE_DIR/rules"

# ---- 2. components ----
echo ""
echo "Which components should be installed?"
echo "  1) Everything (skill + 4 agents + commands + rules) [default]"
echo "  2) Skill only (reference docs, no agents/commands/rules)"
echo "  3) Skill + agents only"
echo "  4) Let me pick individually"
read -r -p "Choice [1]: " COMP_CHOICE
COMP_CHOICE="${COMP_CHOICE:-1}"

INSTALL_SKILL=true
INSTALL_AGENTS=true
INSTALL_COMMANDS=true
INSTALL_RULES=true

case "$COMP_CHOICE" in
  1) ;; # everything, defaults already true
  2) INSTALL_AGENTS=false; INSTALL_COMMANDS=false; INSTALL_RULES=false ;;
  3) INSTALL_COMMANDS=false; INSTALL_RULES=false ;;
  4)
    read -r -p "Install agents? [Y/n]: " a; [[ "$a" =~ ^[Nn]$ ]] && INSTALL_AGENTS=false
    read -r -p "Install commands? [Y/n]: " c; [[ "$c" =~ ^[Nn]$ ]] && INSTALL_COMMANDS=false
    read -r -p "Install rules? [Y/n]: " r; [[ "$r" =~ ^[Nn]$ ]] && INSTALL_RULES=false
    ;;
  *) echo "Invalid choice"; exit 1 ;;
esac

backup_if_exists() {
  local target="$1"
  if [[ -e "$target" ]]; then
    cp -r "$target" "$target.bak.$(date +%s)"
    echo "  Backed up existing $target"
  fi
}

# ---- existing install detection ----
if [[ -d "$SKILLS_DEST" ]]; then
  echo ""
  echo -e "${YELLOW}An existing install was found at $SKILLS_DEST${RESET}"
  read -r -p "Overwrite it? [y/N]: " ow
  [[ "$ow" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 1; }
fi

# ---- skill ----
if [[ "$INSTALL_SKILL" == true ]]; then
  echo "Installing skill -> $SKILLS_DEST"
  backup_if_exists "$SKILLS_DEST"
  rm -rf "$SKILLS_DEST"
  mkdir -p "$(dirname "$SKILLS_DEST")"
  cp -r "$SCRIPT_DIR/solana-tx-landing" "$SKILLS_DEST"
fi

# ---- agents ----
if [[ "$INSTALL_AGENTS" == true ]]; then
  echo "Installing agents -> $AGENTS_DEST"
  mkdir -p "$AGENTS_DEST"
  for f in "$SCRIPT_DIR"/agents/*.md; do
    backup_if_exists "$AGENTS_DEST/$(basename "$f")"
    cp "$f" "$AGENTS_DEST/"
  done
fi

# ---- commands ----
if [[ "$INSTALL_COMMANDS" == true ]]; then
  echo "Installing commands -> $COMMANDS_DEST"
  mkdir -p "$COMMANDS_DEST"
  for f in "$SCRIPT_DIR"/commands/*.md; do
    backup_if_exists "$COMMANDS_DEST/$(basename "$f")"
    cp "$f" "$COMMANDS_DEST/"
  done
fi

# ---- rules ----
if [[ "$INSTALL_RULES" == true ]]; then
  echo "Installing rules -> $RULES_DEST"
  mkdir -p "$RULES_DEST"
  for f in "$SCRIPT_DIR"/rules/*.md; do
    backup_if_exists "$RULES_DEST/$(basename "$f")"
    cp "$f" "$RULES_DEST/"
  done
fi

# ---- CLAUDE.md ----
echo ""
read -r -p "Write project CLAUDE.md to $(pwd)/CLAUDE.md? [y/N]: " cm
if [[ "$cm" =~ ^[Yy]$ ]]; then
  backup_if_exists "$(pwd)/CLAUDE.md"
  cp "$SCRIPT_DIR/CLAUDE.md" "$(pwd)/CLAUDE.md"
  echo "  Written."
fi

echo ""
echo -e "${GREEN}Done.${RESET}"
echo "Installed components:"
[[ "$INSTALL_SKILL" == true ]] && find "$SKILLS_DEST" -name "*.md" 2>/dev/null | sort
[[ "$INSTALL_AGENTS" == true ]] && echo "  agents: $(ls "$SCRIPT_DIR"/agents/*.md | xargs -n1 basename | tr '\n' ' ')"
[[ "$INSTALL_COMMANDS" == true ]] && echo "  commands: $(ls "$SCRIPT_DIR"/commands/*.md | xargs -n1 basename | tr '\n' ' ')"
[[ "$INSTALL_RULES" == true ]] && echo "  rules: $(ls "$SCRIPT_DIR"/rules/*.md | xargs -n1 basename | tr '\n' ' ')"
