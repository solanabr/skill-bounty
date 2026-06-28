#!/usr/bin/env bash
set -euo pipefail

target_root="${1:-$HOME/.codex/skills}"
skill_name="solana-transaction-preflight-skill"
source_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target_dir="$target_root/$skill_name"

mkdir -p "$target_root"
rm -rf "$target_dir"
if [ -d "$source_dir/skill" ]; then
  cp -R "$source_dir/skill" "$target_dir"
else
  cp -R "$source_dir" "$target_dir"
fi

echo "Installed $skill_name to $target_dir"
