#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_TARGET="$HOME/.claude/skills/solana-builder-ops"
TARGET="$DEFAULT_TARGET"
FORCE=false

usage() {
  cat <<'USAGE'
Usage: ./install.sh [--target PATH] [--force]

Installs the solana-builder-ops skill into Claude/Codex-compatible skill storage.

Options:
  --target PATH  Destination directory. Default: ~/.claude/skills/solana-builder-ops
  --force        Replace the target directory if it already exists
  -h, --help     Show this help
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target)
      [[ $# -ge 2 ]] || { echo "--target requires a path" >&2; exit 1; }
      TARGET="$2"
      shift 2
      ;;
    --force)
      FORCE=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

[[ -d "$ROOT_DIR/skill" ]] || { echo "missing skill directory" >&2; exit 1; }

mkdir -p "$(dirname "$TARGET")"
if [[ -e "$TARGET" ]]; then
  if [[ "$FORCE" != true ]]; then
    echo "target already exists: $TARGET" >&2
    echo "rerun with --force to replace it" >&2
    exit 1
  fi
  rm -rf "$TARGET"
fi
mkdir -p "$TARGET"
cp -R "$ROOT_DIR/skill/." "$TARGET/"

echo "Installed solana-builder-ops skill to $TARGET"
