#!/usr/bin/env bash
#
# solana-governance-skill installer
# Installs the skill into a Claude Code / Codex .claude tree.
#
# Usage:
#   ./install.sh                 # install to ~/.claude (personal scope)
#   ./install.sh --project       # install to ./.claude (current project scope)
#   ./install.sh --path <dir>    # install into <dir>/.claude
#   ./install.sh -y | --yes      # non-interactive (assume yes)
#
set -euo pipefail

SKILL_NAME="solana-governance"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

ASSUME_YES=0
SCOPE="personal"
CUSTOM_PATH=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    -y|--yes) ASSUME_YES=1; shift ;;
    --project) SCOPE="project"; shift ;;
    --path) SCOPE="custom"; CUSTOM_PATH="${2:-}"; shift 2 ;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

echo ""
echo "  ╔══════════════════════════════════════════════╗"
echo "  ║        solana-governance-skill installer      ║"
echo "  ║   SPL Governance / Realms for coding agents   ║"
echo "  ╚══════════════════════════════════════════════╝"
echo ""

# Resolve install root
case "$SCOPE" in
  personal) CLAUDE_DIR="${HOME}/.claude" ;;
  project)  CLAUDE_DIR="$(pwd)/.claude" ;;
  custom)
    if [[ -z "$CUSTOM_PATH" ]]; then echo "--path requires a directory" >&2; exit 1; fi
    CLAUDE_DIR="${CUSTOM_PATH%/}/.claude" ;;
esac

echo "  Install target: ${CLAUDE_DIR}"
if [[ "$ASSUME_YES" -ne 1 ]]; then
  read -r -p "  Proceed? [y/N] " reply
  case "$reply" in [yY]|[yY][eE][sS]) ;; *) echo "  Aborted."; exit 0 ;; esac
fi

# Validate source
if [[ ! -f "${SCRIPT_DIR}/skill/SKILL.md" ]]; then
  echo "  ERROR: ${SCRIPT_DIR}/skill/SKILL.md not found. Run from the repo root." >&2
  exit 1
fi

mkdir -p "${CLAUDE_DIR}/skills/${SKILL_NAME}" \
         "${CLAUDE_DIR}/agents" \
         "${CLAUDE_DIR}/commands" \
         "${CLAUDE_DIR}/rules"

# Copy skill content (token-efficient progressive files live here)
cp -R "${SCRIPT_DIR}/skill/." "${CLAUDE_DIR}/skills/${SKILL_NAME}/"
echo "  ✓ skill/        → skills/${SKILL_NAME}/"

# Copy agents / commands / rules if present and non-empty
copy_dir() {
  local src="$1" dest="$2" label="$3"
  if [[ -d "$src" ]] && [[ -n "$(ls -A "$src" 2>/dev/null)" ]]; then
    cp -R "${src}/." "$dest/"
    echo "  ✓ ${label}/"
  fi
}
copy_dir "${SCRIPT_DIR}/agents"   "${CLAUDE_DIR}/agents"   "agents"
copy_dir "${SCRIPT_DIR}/commands" "${CLAUDE_DIR}/commands" "commands"
copy_dir "${SCRIPT_DIR}/rules"    "${CLAUDE_DIR}/rules"    "rules"

echo ""
echo "  Installed. Try one of these prompts in Claude Code:"
echo "    • \"Draft a proposal to transfer 500 USDC from our DAO treasury\""
echo "    • \"Explain what proposal <ADDRESS> actually does and flag any risks\""
echo "    • \"Set up a devnet realm so I can test our governance end to end\""
echo ""
echo "  Routing entry point: skills/${SKILL_NAME}/SKILL.md"
echo ""
