#!/usr/bin/env bash
# Install the solana-api comprehension skill into a Claude Code / Codex agent config.
#
# Safe + minimal: it only COPIES markdown files (the skill + the command + the
# agent + the rule) into your agent's config dirs. No binaries, no network calls,
# nothing opaque. The optional power-path (`gecko-surf`) is a separate, explicit
# `pip install` you run yourself — this installer never touches the network.
#
# Usage:
#   bash install.sh                          # install to ~/.claude
#   CLAUDE_DIR=/path/to/cfg bash install.sh  # install to a custom config dir
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${CLAUDE_DIR:-$HOME/.claude}"
SKILL_NAME="solana-api"

echo "==> Installing the ${SKILL_NAME} skill into ${DEST}"

mkdir -p "${DEST}/skills/${SKILL_NAME}" "${DEST}/commands" "${DEST}/agents" "${DEST}/rules"

# 1) The skill (SKILL.md + the four-job method files + the marquee API playbooks)
cp -R "${SRC_DIR}/skill/." "${DEST}/skills/${SKILL_NAME}/"
echo "    • skill    -> ${DEST}/skills/${SKILL_NAME}/ (SKILL.md + methods + apis/)"

# 2) Command (/comprehend-api)
cp "${SRC_DIR}/commands/"*.md "${DEST}/commands/"
echo "    • command  -> ${DEST}/commands/comprehend-api.md"

# 3) Agent persona (api-comprehension-engineer)
cp "${SRC_DIR}/agents/"*.md "${DEST}/agents/"
echo "    • agent    -> ${DEST}/agents/api-comprehension-engineer.md"

# 4) First-call rule (opt-in)
cp "${SRC_DIR}/rules/"*.md "${DEST}/rules/"
echo "    • rule     -> ${DEST}/rules/first-call.md"

cat <<'EOF'

==> Done.

Use it:
  • Ask your agent: "make a first-call to Helius getAssetsByOwner for <wallet>"
  • Or run the command: /comprehend-api <api-or-openapi-url> <intent>

This skill is an ADDON to the core solana-dev-skill. If you don't have it:
  https://github.com/solana-foundation/solana-dev-skill

Optional power-path — comprehend ANY OpenAPI into first-call-correct MCP tools:
  pip install "gecko-surf[serve]"
  gecko <openapi-url>
  (https://pypi.org/project/gecko-surf/)
EOF
