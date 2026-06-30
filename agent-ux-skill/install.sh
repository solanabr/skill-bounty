#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────
#  agent-ux-skill installer
#  Installs the skill into the Solana AI Kit's skills directory.
# ──────────────────────────────────────────────────────────────────
set -euo pipefail

# ── Config ───────────────────────────────────────────────────────
SKILL_NAME="agent-ux-skill"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_SOURCE="${SCRIPT_DIR}/skill"

# Default install target — can be overridden via env var
SOLANA_AI_KIT_DIR="${SOLANA_AI_KIT_DIR:-$(pwd)/solana-ai-kit}"
SKILLS_DIR="${SOLANA_AI_KIT_DIR}/skills"
TARGET_DIR="${SKILLS_DIR}/${SKILL_NAME}"

# ── Colors ───────────────────────────────────────────────────────
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

info()  { echo -e "${GREEN}[✓]${NC} $*"; }
warn()  { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[✗]${NC} $*"; exit 1; }

# ── Pre-flight checks ───────────────────────────────────────────
echo ""
echo "╔═══════════════════════════════════════════╗"
echo "║   agent-ux-skill — Installer              ║"
echo "╚═══════════════════════════════════════════╝"
echo ""

# Verify source skill directory exists
if [ ! -d "${SKILL_SOURCE}" ]; then
  error "Skill source directory not found at: ${SKILL_SOURCE}"
fi

# Verify SKILL.md exists
if [ ! -f "${SKILL_SOURCE}/SKILL.md" ]; then
  error "SKILL.md not found in ${SKILL_SOURCE}. Aborting."
fi

# Check if Solana AI Kit directory exists
if [ ! -d "${SOLANA_AI_KIT_DIR}" ]; then
  warn "Solana AI Kit directory not found at: ${SOLANA_AI_KIT_DIR}"
  echo ""
  echo "Options:"
  echo "  1. Set SOLANA_AI_KIT_DIR env var to the correct path and re-run."
  echo "  2. Clone the Solana AI Kit first:"
  echo "     git clone https://github.com/solana-labs/solana-ai-kit.git"
  echo ""
  read -rp "Create ${SKILLS_DIR} now? [y/N] " confirm
  if [[ "${confirm}" =~ ^[Yy]$ ]]; then
    mkdir -p "${SKILLS_DIR}"
    info "Created ${SKILLS_DIR}"
  else
    error "Cannot proceed without a target directory. Aborting."
  fi
fi

# Create skills directory if it doesn't exist
mkdir -p "${SKILLS_DIR}"

# ── Install ──────────────────────────────────────────────────────

# Check for existing installation
if [ -d "${TARGET_DIR}" ]; then
  warn "Existing installation found at ${TARGET_DIR}"
  read -rp "Overwrite? [y/N] " overwrite
  if [[ "${overwrite}" =~ ^[Yy]$ ]]; then
    rm -rf "${TARGET_DIR}"
    info "Removed existing installation"
  else
    error "Aborting to preserve existing installation."
  fi
fi

# Copy skill files
cp -r "${SKILL_SOURCE}" "${TARGET_DIR}"
info "Copied skill files to ${TARGET_DIR}"

# Verify installation
EXPECTED_FILES=("SKILL.md" "ux-audit.md" "scaffold-ui.md" "gasless-flow.md")
for file in "${EXPECTED_FILES[@]}"; do
  if [ ! -f "${TARGET_DIR}/${file}" ]; then
    error "Verification failed: ${file} missing from ${TARGET_DIR}"
  fi
done

info "All skill files verified"

# ── Summary ──────────────────────────────────────────────────────
echo ""
echo "╔═══════════════════════════════════════════╗"
echo "║   Installation Complete                    ║"
echo "╚═══════════════════════════════════════════╝"
echo ""
info "Skill installed at: ${TARGET_DIR}"
echo ""
echo "Files installed:"
for file in "${EXPECTED_FILES[@]}"; do
  echo "  • ${file}"
done
echo ""
echo "Usage: Point your AI agent at the skills directory or reference"
echo "the SKILL.md file directly. The skill will auto-route based on"
echo "your prompt."
echo ""
