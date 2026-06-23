#!/usr/bin/env bash
# install.sh — install the Solana Oracle Safety skill into a Claude Code (.claude) config.
#
# Default behavior:
#   - copies skill/    -> <target>/skills/ext/oracle-safety/
#   - copies commands/ -> <target>/commands/
#   - copies rules/    -> <target>/rules/
#   - initializes the solana-dev-skill submodule (best-effort)
#   - does NOT install agents (opt-in via install-custom.sh --agents)
#
# Target defaults to "$HOME/.claude". Override with: TARGET=/path ./install.sh
# For Codex / non-Claude tools (.agents layout) or to include agents, use install-custom.sh.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${TARGET:-$HOME/.claude}"
SKILL_SUBDIR="skills/ext/oracle-safety"

say()  { printf '\033[36m%s\033[0m\n' "$*"; }
ok()   { printf '\033[32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[33m! %s\033[0m\n' "$*"; }

say "Installing solana-oracle-skill -> $TARGET"

# 1. Best-effort submodule init (needs git + network; skill works without it).
if command -v git >/dev/null 2>&1 && [ -f "$SCRIPT_DIR/.gitmodules" ] && [ -d "$SCRIPT_DIR/.git" ]; then
  ( cd "$SCRIPT_DIR" && git submodule update --init --recursive ) \
    && ok "submodules initialized" \
    || warn "could not init submodules (core skill links may be unresolved) — continuing"
else
  warn "skipping submodule init (no git repo / .gitmodules) — continuing"
fi

# 2. Copy skill, commands, rules (idempotent: mkdir -p + cp overwrites).
mkdir -p "$TARGET/$SKILL_SUBDIR" "$TARGET/commands" "$TARGET/rules"

cp -R "$SCRIPT_DIR/skill/." "$TARGET/$SKILL_SUBDIR/"
ok "skill      -> $TARGET/$SKILL_SUBDIR/"

cp "$SCRIPT_DIR"/commands/*.md "$TARGET/commands/"
ok "commands   -> $TARGET/commands/ (audit-oracle-usage, add-price-feed, verify-oracle-staleness)"

cp "$SCRIPT_DIR"/rules/*.md "$TARGET/rules/"
ok "rules      -> $TARGET/rules/ (oracle-rust, oracle-typescript)"

# 3. Summary + how to wire into the kit hub SKILL.md.
cat <<EOF

$(say "Done.")
Installed the oracle-safety skill (entry: $TARGET/$SKILL_SUBDIR/SKILL.md).

Agents were NOT installed (opt-in). To include them and/or target a Codex .agents layout:
  ./install-custom.sh --agents
  ./install-custom.sh --target ~/.config/agent --codex --agents

If you maintain a hub SKILL.md, add a routing entry:
  - ext/oracle-safety/SKILL.md — Safe oracle integration & audit (Pyth + Switchboard):
    staleness, confidence, exponent, manipulation resistance, on-chain + client.
  Commands: /audit-oracle-usage  /add-price-feed  /verify-oracle-staleness
EOF
