#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ERRORS=0

fail() { echo "FAIL: $*" >&2; ERRORS=$((ERRORS + 1)); }
ok() { echo "OK: $*"; }

check_frontmatter() {
  local file="$1"
  local required="$2"
  if ! grep -q '^---$' "$file"; then
    fail "$file: missing frontmatter"
    return
  fi
  for field in $required; do
    if ! awk '/^---$/{if(++n==2) exit} n==1 && $0 ~ /^'"$field"':/' "$file" | grep -q .; then
      fail "$file: missing frontmatter field '$field'"
    fi
  done
}

step() { echo "▸ $*"; }

step "Checking agents..."
for f in "$ROOT/agents/"*.md; do
  [ -f "$f" ] || continue
  check_frontmatter "$f" "name description model"
done

step "Checking commands..."
for f in "$ROOT/commands/"*.md; do
  [ -f "$f" ] || continue
  check_frontmatter "$f" "description"
done

step "Checking SKILL.md files..."
while IFS= read -r f; do
  check_frontmatter "$f" "name description"
done < <(find "$ROOT/skill" -name 'SKILL.md' -type f)

step "Checking for placeholder content..."
if grep -rniE '\bTODO\b|\bFIXME\b|Lorem ipsum' "$ROOT" \
  --include='*.md' --include='*.yaml' --include='*.py' \
  --exclude-dir='.git' --exclude-dir='.cursor' --exclude-dir='scripts' 2>/dev/null; then
  fail "Placeholder content found in tracked files"
else
  ok "No placeholder markers"
fi

step "Validating JSON schemas..."
if command -v python3 >/dev/null 2>&1; then
  python3 "$ROOT/tests/validate_data.py" || ERRORS=$((ERRORS + 1))
elif command -v python >/dev/null 2>&1; then
  python "$ROOT/tests/validate_data.py" || ERRORS=$((ERRORS + 1))
elif command -v node >/dev/null 2>&1; then
  node "$ROOT/tests/validate_data.js" || ERRORS=$((ERRORS + 1))
else
  echo "! Python/Node not found; skipping JSON schema validation"
fi

step "Running tests..."
if command -v python3 >/dev/null 2>&1; then
  python3 -m pytest "$ROOT/tests/" -q 2>/dev/null || python3 -m unittest discover -s "$ROOT/tests" -q || ERRORS=$((ERRORS + 1))
elif command -v python >/dev/null 2>&1; then
  python -m pytest "$ROOT/tests/" -q 2>/dev/null || python -m unittest discover -s "$ROOT/tests" -q || ERRORS=$((ERRORS + 1))
else
  echo "! Python not found; skipping engine tests (install Python 3.9+ to run)"
fi

if [ "$ERRORS" -gt 0 ]; then
  echo ""
  echo "Validation failed with $ERRORS error(s)."
  exit 1
fi

echo ""
ok "All validation checks passed."
