#!/usr/bin/env bash
# install.sh — install the solana-funding skill for Claude Code.
#
# By default it installs to your personal skills dir (~/.claude/skills/solana-funding),
# so `/find-funding` works in any project. Pass a target dir to install elsewhere
# (e.g. into a checkout of solana-ai-kit).
#
#   ./install.sh                       # -> ~/.claude/skills/solana-funding
#   ./install.sh /path/to/solana-ai-kit/skills
#
# Read-only copy. Installs no secrets. Copy .env.example to .env yourself if you use
# an optional advanced path.

set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_ROOT="${1:-$HOME/.claude/skills}"
DEST="$DEST_ROOT/solana-funding"

echo "Installing solana-funding skill"
echo "  from: $SRC_DIR"
echo "  to:   $DEST"

mkdir -p "$DEST"

# Copy the skill content, the runnable command and helper script, and the docs.
# Exclude any local secrets explicitly (belt-and-suspenders; .env is git-ignored anyway).
for item in skill commands scripts README.md LICENSE CLAUDE.md .env.example; do
  if [ -e "$SRC_DIR/$item" ]; then
    cp -R "$SRC_DIR/$item" "$DEST/"
  fi
done

# Never copy a real .env.
rm -f "$DEST/.env" 2>/dev/null || true

echo
echo "Done. The skill entry point is: $DEST/skill/SKILL.md"
echo "Try it in Claude Code with:  /find-funding"
echo "Or run discovery directly:   npx tsx \"$DEST/scripts/fetch-listings.ts\""
