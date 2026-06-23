#!/usr/bin/env bash
# install-custom.sh — install the Solana Oracle Safety skill with options.
#
# Flags:
#   --agents          also install agents/ -> <target>/agents/ (oracle-integration-engineer, -security-reviewer)
#   --target <dir>    override the config dir (default: $HOME/.claude, or $HOME/.agents with --codex)
#   --codex           use the .agents/ layout (Codex / Cursor / Windsurf / non-Claude tools)
#   --skill-only      install only skill/ (no commands/rules/agents)
#   --no-submodule    skip submodule init
#   -h | --help       show this help
#
# Examples:
#   ./install-custom.sh --agents
#   ./install-custom.sh --target ~/.config/myagent --codex --agents
#   ./install-custom.sh --skill-only
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_SUBDIR="skills/ext/oracle-safety"

WITH_AGENTS=0
SKILL_ONLY=0
DO_SUBMODULE=1
CODEX=0
TARGET=""

say()  { printf '\033[36m%s\033[0m\n' "$*"; }
ok()   { printf '\033[32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[33m! %s\033[0m\n' "$*"; }
die()  { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# Print the leading comment block (everything from line 2 up to the first non-# line).
usage() { awk 'NR==1{next} /^#/{sub(/^# ?/,""); print; next} {exit}' "$0"; exit 0; }

while [ $# -gt 0 ]; do
  case "$1" in
    --agents)       WITH_AGENTS=1 ;;
    --skill-only)   SKILL_ONLY=1 ;;
    --no-submodule) DO_SUBMODULE=0 ;;
    --codex)        CODEX=1 ;;
    --target)       shift; [ $# -gt 0 ] || die "--target needs a path"; TARGET="$1" ;;
    -h|--help)      usage ;;
    *)              die "unknown flag: $1 (try --help)" ;;
  esac
  shift
done

# Default target depends on layout.
if [ -z "$TARGET" ]; then
  if [ "$CODEX" -eq 1 ]; then TARGET="$HOME/.agents"; else TARGET="$HOME/.claude"; fi
fi

say "Installing solana-oracle-skill -> $TARGET  (codex=$CODEX agents=$WITH_AGENTS skill-only=$SKILL_ONLY)"

# Submodule init (best-effort).
if [ "$DO_SUBMODULE" -eq 1 ] && command -v git >/dev/null 2>&1 \
   && [ -f "$SCRIPT_DIR/.gitmodules" ] && [ -d "$SCRIPT_DIR/.git" ]; then
  ( cd "$SCRIPT_DIR" && git submodule update --init --recursive ) \
    && ok "submodules initialized" || warn "submodule init failed — continuing"
else
  warn "skipping submodule init"
fi

# Skill (always).
mkdir -p "$TARGET/$SKILL_SUBDIR"
cp -R "$SCRIPT_DIR/skill/." "$TARGET/$SKILL_SUBDIR/"
ok "skill    -> $TARGET/$SKILL_SUBDIR/"

# Commands + rules (unless skill-only).
if [ "$SKILL_ONLY" -eq 0 ]; then
  mkdir -p "$TARGET/commands" "$TARGET/rules"
  cp "$SCRIPT_DIR"/commands/*.md "$TARGET/commands/"; ok "commands -> $TARGET/commands/"
  cp "$SCRIPT_DIR"/rules/*.md    "$TARGET/rules/";    ok "rules    -> $TARGET/rules/"
fi

# Agents (opt-in).
if [ "$WITH_AGENTS" -eq 1 ] && [ "$SKILL_ONLY" -eq 0 ]; then
  mkdir -p "$TARGET/agents"
  cp "$SCRIPT_DIR"/agents/*.md "$TARGET/agents/"
  ok "agents   -> $TARGET/agents/ (oracle-integration-engineer, oracle-security-reviewer)"
fi

cat <<EOF

$(say "Done.")
Entry: $TARGET/$SKILL_SUBDIR/SKILL.md
Layout: $([ "$CODEX" -eq 1 ] && echo ".agents (Codex/Cursor/Windsurf)" || echo ".claude (Claude Code)")

Kit hub routing entry (if you maintain one):
  - ext/oracle-safety/SKILL.md — Safe oracle integration & audit (Pyth + Switchboard).
EOF
