#!/usr/bin/env bash
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIT_SKILLS_DIR="${SOLANA_AI_KIT_PATH:-$HOME/.solana-ai-kit}/skills"

echo "x402 Payment Skill installer"
echo ""

# Copy skill files into the kit if KIT path exists
if [[ -d "$KIT_SKILLS_DIR" ]]; then
  DEST="$KIT_SKILLS_DIR/x402-payment-skill"
  mkdir -p "$DEST"
  cp -r "$SKILL_DIR/skill" "$DEST/"
  [[ -d "$SKILL_DIR/agents" ]] && cp -r "$SKILL_DIR/agents" "$DEST/"
  [[ -d "$SKILL_DIR/examples" ]] && cp -r "$SKILL_DIR/examples" "$DEST/"
  echo "Skill files installed to $DEST"
else
  # Install to ~/.claude/skills/ (Claude Code default)
  DEST="$HOME/.claude/skills/x402-payment-skill"
  mkdir -p "$DEST"
  cp -r "$SKILL_DIR/skill" "$DEST/"
  [[ -d "$SKILL_DIR/agents" ]] && cp -r "$SKILL_DIR/agents" "$DEST/"
  [[ -d "$SKILL_DIR/examples" ]] && cp -r "$SKILL_DIR/examples" "$DEST/"
  echo "Skill files installed to $DEST"
  echo "(Set SOLANA_AI_KIT_PATH to auto-install into the kit)"
fi

echo ""
echo "Optional: set HELIUS_RPC_URL for better RPC reliability:"
echo "  export HELIUS_RPC_URL=https://rpc.helius.xyz/?api-key=<your-key>"
echo ""
echo "Quick start (dry run — no real funds):"
echo "  Use x402-payment-skill to simulate paying 0.50 USDC to <recipient>."
echo "  Mode: dry_run."
echo ""
echo "Skill entry point: $DEST/skill/SKILL.md"
