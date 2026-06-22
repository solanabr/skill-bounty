#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/skill"
SKILL_NAME="solana-payment-ops"

print_help() {
  cat <<'HELP'
Solana Payment Ops Skill custom installer

Usage:
  ./install-custom.sh
  ./install-custom.sh --project
  ./install-custom.sh --path /custom/skills/dir

Targets:
  personal: ~/.claude/skills/solana-payment-ops
  project:  ./.claude/skills/solana-payment-ops
  custom:   <path>/solana-payment-ops
HELP
}

INSTALL_BASE=""

case "${1:-}" in
  -h|--help)
    print_help
    exit 0
    ;;
  --project)
    INSTALL_BASE=".claude/skills"
    ;;
  --path)
    if [[ -z "${2:-}" ]]; then
      echo "Missing path after --path" >&2
      exit 1
    fi
    INSTALL_BASE="$2"
    ;;
  "")
    echo "Select installation target:"
    echo "1. Personal: ~/.claude/skills"
    echo "2. Project: ./.claude/skills"
    echo "3. Custom path"
    read -r -p "Choice [1-3]: " choice
    case "$choice" in
      1) INSTALL_BASE="$HOME/.claude/skills" ;;
      2) INSTALL_BASE=".claude/skills" ;;
      3)
        read -r -p "Custom skills directory: " custom_path
        INSTALL_BASE="$custom_path"
        ;;
      *)
        echo "Invalid choice." >&2
        exit 1
        ;;
    esac
    ;;
  *)
    echo "Unknown option: $1" >&2
    print_help
    exit 1
    ;;
esac

TARGET_DIR="$INSTALL_BASE/$SKILL_NAME"

mkdir -p "$INSTALL_BASE"
if [[ -d "$TARGET_DIR" ]]; then
  read -r -p "$TARGET_DIR exists. Overwrite? [y/N] " overwrite
  if [[ ! "$overwrite" =~ ^[Yy]$ ]]; then
    echo "Installation cancelled."
    exit 0
  fi
  rm -rf "$TARGET_DIR"
fi

mkdir -p "$TARGET_DIR"
cp -R "$SOURCE_DIR"/. "$TARGET_DIR"/

echo "Installed $SKILL_NAME to $TARGET_DIR"
echo "Add project-specific guidance from CLAUDE.md manually if you do not want to overwrite an existing config."

