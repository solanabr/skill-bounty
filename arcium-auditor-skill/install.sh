#!/usr/bin/env bash
# Install the arcium-auditor skill into the agent skill directories.
# Default: symlink. Use --copy to copy, --dry-run to preview.
set -euo pipefail

SKILL_NAME="arcium-auditor"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/skill"

MODE="symlink"
DRY_RUN=0
for arg in "$@"; do
  case "$arg" in
    --copy) MODE="copy" ;;
    --dry-run) DRY_RUN=1 ;;
    -h|--help) echo "usage: ./install.sh [--copy] [--dry-run]"; exit 0 ;;
    *) echo "unknown arg: $arg" >&2; exit 1 ;;
  esac
done

# Target dirs: Claude Code + the .agents canonical store (kit convention). Each is
# installed only if its parent exists, so this works on either setup.
TARGETS=("$HOME/.claude/skills/$SKILL_NAME" "$HOME/.agents/skills/$SKILL_NAME")

if [ ! -f "$SRC_DIR/SKILL.md" ]; then
  echo "error: $SRC_DIR/SKILL.md not found" >&2; exit 1
fi

for dest in "${TARGETS[@]}"; do
  parent="$(dirname "$dest")"
  if [ ! -d "$parent" ]; then
    echo "skip: $parent does not exist (agent not installed here)"; continue
  fi
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    echo "skip: $dest already exists (remove it first to reinstall)"; continue
  fi
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[dry-run] $MODE  $SRC_DIR  ->  $dest"; continue
  fi
  if [ "$MODE" = "copy" ]; then
    cp -R "$SRC_DIR" "$dest"; echo "copied  -> $dest"
  else
    ln -s "$SRC_DIR" "$dest"; echo "linked  -> $dest"
  fi
done

echo "done. Invoke with: \"audit my Arcium program\""
