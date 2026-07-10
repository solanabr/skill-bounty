#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: ./install.sh [--project]

Installs the skill without overwriting an existing destination.
  default   ~/.claude/skills/solana-alt-ops
  --project ./.claude/skills/solana-alt-ops
EOF
}

case "${1:-}" in
  "") target_root="${HOME}/.claude/skills" ;;
  --project) target_root="$(pwd)/.claude/skills" ;;
  -h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

source_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/skill"
target="${target_root}/solana-alt-ops"

if [[ ! -f "${source_dir}/SKILL.md" ]]; then
  printf 'SKILL.md not found at %s\n' "${source_dir}" >&2
  exit 1
fi

if [[ -e "${target}" ]]; then
  printf 'Refusing to overwrite existing skill: %s\n' "${target}" >&2
  exit 1
fi

mkdir -p "${target_root}"
cp -R "${source_dir}" "${target}"
printf 'Installed solana-alt-ops to %s\n' "${target}"
