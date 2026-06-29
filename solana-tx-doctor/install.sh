#!/usr/bin/env bash
#
# solana-tx-doctor — installer for Claude Code Agent Skills
# Installs the skill into ~/.claude/skills/solana-tx-doctor
#
# Usage:
#   ./install.sh        # interactive (asks for confirmation)
#   ./install.sh -y     # non-interactive, accept defaults
#   ./install.sh -h     # help

set -euo pipefail

SKILL_NAME="solana-tx-doctor"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_DEFAULT="${HOME}/.claude/skills/${SKILL_NAME}"

YES=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes) YES=1 ;;
    -h|--help)
      cat <<EOF
solana-tx-doctor installer

  ./install.sh        Install to ~/.claude/skills/${SKILL_NAME} (asks first)
  ./install.sh -y     Install without confirmation
  ./install.sh -h     Show this help

After installing, restart Claude Code (or run /skills) and ask, e.g.:
  "my Solana transaction failed with custom program error 0x1, diagnose it"
EOF
      exit 0
      ;;
    *) echo "Unknown option: $arg (use -h)"; exit 1 ;;
  esac
done

echo "=============================================="
echo "  solana-tx-doctor — Claude Code skill installer"
echo "=============================================="
echo "Source: ${SCRIPT_DIR}/skill"
echo "Target: ${DEST_DEFAULT}"
echo

if [ ! -d "${SCRIPT_DIR}/skill" ]; then
  echo "ERROR: ${SCRIPT_DIR}/skill not found. Run this script from the repo root." >&2
  exit 1
fi

if [ "$YES" -ne 1 ]; then
  read -r -p "Install ${SKILL_NAME} to ${DEST_DEFAULT}? [y/N] " reply
  case "$reply" in
    y|Y|yes|YES) ;;
    *) echo "Aborted."; exit 0 ;;
  esac
fi

mkdir -p "$(dirname "${DEST_DEFAULT}")"
if [ -d "${DEST_DEFAULT}" ]; then
  backup="${DEST_DEFAULT}.bak.$(date +%s 2>/dev/null || echo old)"
  echo "Existing install found — backing up to ${backup}"
  mv "${DEST_DEFAULT}" "${backup}"
fi

cp -R "${SCRIPT_DIR}/skill" "${DEST_DEFAULT}"

# Optional: copy agents/ and commands/ if present
for extra in agents commands; do
  if [ -d "${SCRIPT_DIR}/${extra}" ]; then
    cp -R "${SCRIPT_DIR}/${extra}" "${DEST_DEFAULT}/${extra}"
  fi
done

echo
echo "✅ Installed ${SKILL_NAME} → ${DEST_DEFAULT}"
echo "Restart Claude Code (or run /skills) and try:"
echo "  \"diagnose this Solana tx: <signature>\""
