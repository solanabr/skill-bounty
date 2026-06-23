#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="solana-tx-landing"

# ---- colors ----
BOLD='\033[1m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RESET='\033[0m'

SKILLS_DEST="$HOME/.claude/skills/$SKILL_NAME"
AGENTS_DEST="$HOME/.claude/agents"
COMMANDS_DEST="$HOME/.claude/commands"
RULES_DEST="$HOME/.claude/rules"
ASSUME_YES=false
PROJECT_SCOPE=false
WITH_FOUNDATION=false

usage() {
  cat <<'EOF'
Usage: ./install.sh [options]

  -y, --yes              skip confirmation prompts for this skill's own files
      --project          install everything under ./.claude/ instead of ~/.claude/
      --with-foundation  also clone+install solana-foundation/solana-dev-skill if missing,
                          without prompting (this is a separate, more consequential action - it is NEVER triggered by -y/--yes alone, it requires this flag
                          explicitly)
  -h, --help             show this help

CLAUDE.md is always written to the current directory (./CLAUDE.md), never the global
~/.claude/CLAUDE.md, to avoid silently overwriting an unrelated global config. Existing files
are always backed up (.bak) before being overwritten.

For granular control (choosing which components to install, custom paths), use ./install-custom.sh
instead.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -y|--yes) ASSUME_YES=true; shift ;;
    --project) PROJECT_SCOPE=true; shift ;;
    --with-foundation) WITH_FOUNDATION=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1"; usage; exit 1 ;;
  esac
done

if [[ "$PROJECT_SCOPE" == true ]]; then
  SKILLS_DEST="$(pwd)/.claude/skills/$SKILL_NAME"
  AGENTS_DEST="$(pwd)/.claude/agents"
  COMMANDS_DEST="$(pwd)/.claude/commands"
  RULES_DEST="$(pwd)/.claude/rules"
fi

printf "${CYAN}${BOLD}"
cat <<'EOF'
  ____        _                    _              _              _ _
 / ___|  ___ | | __ _ _ __   __ _  | |_ __  __     | | __ _ _ __   __| (_)_ __   __ _
 \___ \ / _ \| |/ _` | '_ \ / _` | | __\ \/ /____  | |/ _` | '_ \ / _` | | '_ \ / _` |
  ___) | (_) | | (_| | | | | (_| | | |_ >  <_____| | | (_| | | | | (_| | | | | | (_| |
 |____/ \___/|_|\__,_|_| |_|\__, |  \__/_/\_\      |_|\__,_|_| |_|\__,_|_|_| |_|\__, |
                            |___/                                              |___/
EOF
printf "${RESET}\n"
echo "Compute budgets, priority fees, ALTs, retry/confirmation, Jito bundles."
echo ""

confirm() {
  [[ "$ASSUME_YES" == true ]] && return 0
  read -r -p "$1 [y/N] " reply
  [[ "$reply" =~ ^[Yy]$ ]]
}

backup_if_exists() {
  local target="$1"
  if [[ -e "$target" ]]; then
    cp -r "$target" "$target.bak.$(date +%s)"
    echo "  Backed up existing $target"
  fi
}

# ---- optional foundation dependency ----
# Deliberately NOT covered by -y/--yes: installing a separate third-party project's skill into
# the user's global ~/.claude is a more consequential action than installing this skill's own
# files, so it always needs either an explicit interactive "y" or --with-foundation.
if ! [[ -d "$HOME/.claude/skills/solana-dev" ]]; then
  echo -e "${YELLOW}Note:${RESET} the foundation solana-dev-skill wasn't found at ~/.claude/skills/solana-dev."
  echo "This skill is designed to complement it (not required to function)."
  PROCEED_FOUNDATION=false
  if [[ "$WITH_FOUNDATION" == true ]]; then
    PROCEED_FOUNDATION=true
  else
    read -r -p "Clone and install solana-foundation/solana-dev-skill now? [y/N] " reply
    [[ "$reply" =~ ^[Yy]$ ]] && PROCEED_FOUNDATION=true
  fi
  if [[ "$PROCEED_FOUNDATION" == true ]]; then
    TMP_DIR="$(mktemp -d)"
    if git clone --depth 1 https://github.com/solana-foundation/solana-dev-skill "$TMP_DIR/solana-dev-skill"; then
      bash "$TMP_DIR/solana-dev-skill/install.sh" || echo "  Foundation skill install script failed - continuing anyway."
      rm -rf "$TMP_DIR"
    else
      echo "  Clone failed - continuing without it. You can install it manually later."
    fi
  else
    echo "  Skipped."
  fi
fi

# ---- skill ----
echo ""
echo "Installing skill to: $SKILLS_DEST"
if [[ -d "$SKILLS_DEST" ]]; then
  backup_if_exists "$SKILLS_DEST"
  rm -rf "$SKILLS_DEST"
fi
mkdir -p "$(dirname "$SKILLS_DEST")"
cp -r "$SCRIPT_DIR/solana-tx-landing" "$SKILLS_DEST"

# ---- agents ----
echo "Installing agents to: $AGENTS_DEST"
mkdir -p "$AGENTS_DEST"
for f in "$SCRIPT_DIR"/agents/*.md; do
  backup_if_exists "$AGENTS_DEST/$(basename "$f")"
  cp "$f" "$AGENTS_DEST/"
done

# ---- commands ----
echo "Installing commands to: $COMMANDS_DEST"
mkdir -p "$COMMANDS_DEST"
for f in "$SCRIPT_DIR"/commands/*.md; do
  backup_if_exists "$COMMANDS_DEST/$(basename "$f")"
  cp "$f" "$COMMANDS_DEST/"
done

# ---- rules ----
echo "Installing rules to: $RULES_DEST"
mkdir -p "$RULES_DEST"
for f in "$SCRIPT_DIR"/rules/*.md; do
  backup_if_exists "$RULES_DEST/$(basename "$f")"
  cp "$f" "$RULES_DEST/"
done

# ---- CLAUDE.md (always project-scoped, never the global file) ----
CLAUDE_MD_DEST="$(pwd)/CLAUDE.md"
echo "Writing project config to: $CLAUDE_MD_DEST"
backup_if_exists "$CLAUDE_MD_DEST"
cp "$SCRIPT_DIR/CLAUDE.md" "$CLAUDE_MD_DEST"

echo ""
echo -e "${GREEN}Done.${RESET} Try asking your agent things like:"
echo '  "why did my transaction fail to land"'
echo '  "what compute unit limit should I set for this swap"'
echo '  "/debug-stuck-tx <signature>"'
echo '  "/optimize-fees <account1,account2>"'
echo '  "/network-health"'
