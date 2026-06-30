#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage:
  ./install.sh --dest <skills-dir>

Example:
  ./install.sh --dest ~/.claude/skills
  ./install.sh --dest .tmp/skills
USAGE
}

DEST=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dest)
      DEST="${2:-}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$DEST" ]]; then
  echo "Missing required --dest <skills-dir>" >&2
  usage >&2
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="$DEST/solana-liquidity-position-manager"

mkdir -p "$DEST"
rm -rf "$TARGET"
cp -R "$ROOT/skill" "$TARGET"

echo "Installed solana-liquidity-position-manager to $TARGET"
