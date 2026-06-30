#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd "$(dirname "$0")" && pwd)
TARGET_DIR=${1:-"$HOME/.claude/skills/ext/solana-launch-readiness"}

for required in README.md SKILL.md LICENSE; do
  if [ ! -f "$SCRIPT_DIR/$required" ]; then
    echo "Missing required file: $required" >&2
    exit 1
  fi
done

for required_dir in examples prompts; do
  if [ ! -d "$SCRIPT_DIR/$required_dir" ]; then
    echo "Missing required directory: $required_dir" >&2
    exit 1
  fi
done

mkdir -p "$TARGET_DIR"
mkdir -p "$TARGET_DIR/examples"
mkdir -p "$TARGET_DIR/prompts"

cp "$SCRIPT_DIR/README.md" "$TARGET_DIR/README.md"
cp "$SCRIPT_DIR/SKILL.md" "$TARGET_DIR/SKILL.md"
cp "$SCRIPT_DIR/LICENSE" "$TARGET_DIR/LICENSE"
cp "$SCRIPT_DIR/examples/"*.md "$TARGET_DIR/examples/"
cp "$SCRIPT_DIR/prompts/"*.md "$TARGET_DIR/prompts/"

echo "Installed solana-launch-readiness skill to:"
echo "$TARGET_DIR"
