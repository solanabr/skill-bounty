#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="solana-payments-ops"
CLAUDE_SKILLS_HOME="${CLAUDE_SKILLS_HOME:-$HOME/.claude/skills}"
CODEX_SKILLS_HOME="${CODEX_SKILLS_HOME:-$HOME/.codex/skills}"
CLAUDE_TARGET="$CLAUDE_SKILLS_HOME/$SKILL_NAME"
CODEX_TARGET="$CODEX_SKILLS_HOME/$SKILL_NAME"

usage() {
  printf 'Usage: %s [--claude-only|--codex-only]\n' "$0"
  printf '\nEnvironment overrides:\n'
  printf '  CLAUDE_SKILLS_HOME=/path/to/skills\n'
  printf '  CODEX_SKILLS_HOME=/path/to/skills\n'
}

install_one() {
  local target="$1"
  local label="$2"
  local parent
  parent="$(dirname "$target")"

  mkdir -p "$parent"

  if [ -e "$target" ]; then
    local backup
    backup="${target}.backup.$(date -u +%Y%m%dT%H%M%SZ)"
    mv "$target" "$backup"
    printf '%s existing install moved to %s\n' "$label" "$backup"
  fi

  mkdir -p "$target"
  cp -R "$SCRIPT_DIR/skill/." "$target/"
  printf '%s installed to %s\n' "$label" "$target"
}

mode="both"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --claude-only)
      mode="claude"
      ;;
    --codex-only)
      mode="codex"
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'Unknown option: %s\n' "$1" >&2
      usage >&2
      exit 1
      ;;
  esac
  shift
done

case "$mode" in
  both)
    install_one "$CLAUDE_TARGET" "Claude"
    if [ -d "$CODEX_SKILLS_HOME" ]; then
      install_one "$CODEX_TARGET" "Codex"
    else
      printf 'Codex skills home not found at %s; skipped Codex mirror.\n' "$CODEX_SKILLS_HOME"
    fi
    ;;
  claude)
    install_one "$CLAUDE_TARGET" "Claude"
    ;;
  codex)
    install_one "$CODEX_TARGET" "Codex"
    ;;
esac

printf 'Done. Invoke as: use solana-payments-ops for payment readiness, reconciliation, wallet-risk triage, or incident response.\n'

