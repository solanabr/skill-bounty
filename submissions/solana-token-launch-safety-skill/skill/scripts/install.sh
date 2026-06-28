#!/usr/bin/env bash
set -euo pipefail

target_root="${1:-${CODEX_HOME:-$HOME/.codex}/skills}"
skill_name="solana-token-launch-safety-skill"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "$script_dir/.." && pwd)"

mkdir -p "$target_root"
rm -rf "$target_root/$skill_name"
cp -R "$repo_root" "$target_root/$skill_name"

echo "Installed $skill_name to $target_root/$skill_name"
