#!/usr/bin/env bash
set -euo pipefail

# Solana Fundraising Skill Installer
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/solanabr/solana-fundraising-skill/main/install.sh | bash
#   bash install.sh /path/to/project
#   bash install.sh --agents /path/to/project

REPO_URL="https://github.com/solanabr/solana-fundraising-skill.git"
SCRIPT_VERSION="dev"

LATEST_TAG=$(git ls-remote --tags --sort=-v:refname "$REPO_URL" 'refs/tags/v*' 2>/dev/null \
  | head -1 | sed 's|.*refs/tags/||; s|\^{}||' || true)
BRANCH="${LATEST_TAG:-main}"

AGENTS_ONLY=false
TARGET_ARG=""
for arg in "$@"; do
  case "$arg" in
    --agents) AGENTS_ONLY=true ;;
    *) TARGET_ARG="$arg" ;;
  esac
done

TARGET_DIR="${TARGET_ARG:-.}"
mkdir -p "$TARGET_DIR"
TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"

if [ "$AGENTS_ONLY" = true ]; then
  CONFIG_DIR=".agents"
else
  CONFIG_DIR=".claude"
fi

step() { printf '▸ %s\n' "$*"; }
ok() { printf '✓ %s\n' "$*"; }
warn() { printf '! %s\n' "$*"; }

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

LOCAL_SRC="${SOLANA_FUNDRAISING_SKILL_LOCAL_SRC:-}"
if [ -n "$LOCAL_SRC" ] && [ -d "$LOCAL_SRC/skill" ]; then
  step "Using local source: $LOCAL_SRC"
  mkdir -p "$TEMP_DIR/repo"
  cp -r "$LOCAL_SRC/skill" "$TEMP_DIR/repo/skill"
  cp -r "$LOCAL_SRC/commands" "$TEMP_DIR/repo/commands"
  cp -r "$LOCAL_SRC/agents" "$TEMP_DIR/repo/agents"
  cp -r "$LOCAL_SRC/rules" "$TEMP_DIR/repo/rules"
  cp -r "$LOCAL_SRC/investors" "$TEMP_DIR/repo/investors"
  cp -r "$LOCAL_SRC/grants" "$TEMP_DIR/repo/grants"
  cp -r "$LOCAL_SRC/examples" "$TEMP_DIR/repo/examples"
  [ -f "$LOCAL_SRC/VERSION" ] && cp "$LOCAL_SRC/VERSION" "$TEMP_DIR/repo/VERSION"
else
  step "Cloning repository (branch: $BRANCH)..."
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$TEMP_DIR/repo" 2>&1 | tail -1 || true
fi

[ -f "$TEMP_DIR/repo/VERSION" ] && SCRIPT_VERSION="$(awk '{print $NF}' "$TEMP_DIR/repo/VERSION")"

step "Installing Solana Fundraising Skill v$SCRIPT_VERSION to: $TARGET_DIR ($CONFIG_DIR/)"

mkdir -p "$TARGET_DIR/$CONFIG_DIR/skills/solana-fundraising"
mkdir -p "$TARGET_DIR/$CONFIG_DIR/commands"
mkdir -p "$TARGET_DIR/$CONFIG_DIR/agents"
mkdir -p "$TARGET_DIR/$CONFIG_DIR/rules"
mkdir -p "$TARGET_DIR/$CONFIG_DIR/context"

cp -r "$TEMP_DIR/repo/skill/"* "$TARGET_DIR/$CONFIG_DIR/skills/solana-fundraising/"
cp -r "$TEMP_DIR/repo/investors" "$TARGET_DIR/$CONFIG_DIR/skills/solana-fundraising/"
cp -r "$TEMP_DIR/repo/grants" "$TARGET_DIR/$CONFIG_DIR/skills/solana-fundraising/"
cp -r "$TEMP_DIR/repo/examples" "$TARGET_DIR/$CONFIG_DIR/skills/solana-fundraising/"
cp "$TEMP_DIR/repo/commands/"*.md "$TARGET_DIR/$CONFIG_DIR/commands/"
cp "$TEMP_DIR/repo/agents/"*.md "$TARGET_DIR/$CONFIG_DIR/agents/"
cp "$TEMP_DIR/repo/rules/"*.md "$TARGET_DIR/$CONFIG_DIR/rules/"

GITIGNORE="$TARGET_DIR/.gitignore"
CONTEXT_PATTERN="$CONFIG_DIR/context/"
if [ ! -f "$GITIGNORE" ]; then
  echo "# Solana Fundraising Skill" > "$GITIGNORE"
fi
if ! grep -qF "$CONTEXT_PATTERN" "$GITIGNORE" 2>/dev/null; then
  echo "$CONTEXT_PATTERN" >> "$GITIGNORE"
  ok "Added $CONTEXT_PATTERN to .gitignore"
fi

ok "Installation complete!"
echo ""
echo "Next steps:"
echo "  1. cd $TARGET_DIR"
echo "  2. Try /fundraise-prepare or /investor-match"
echo "  3. Save founder context to $CONFIG_DIR/context/fundraising.md"
if [ "$AGENTS_ONLY" = true ]; then
  echo ""
  echo "Installed into $CONFIG_DIR/ (--agents mode for Cursor/Windsurf)."
fi
