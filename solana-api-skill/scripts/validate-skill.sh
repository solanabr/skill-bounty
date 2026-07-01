#!/usr/bin/env bash
# Structural validation for solana-api-skill: required files, SKILL.md frontmatter,
# internal link targets, and a report of any unverified (<!-- VERIFY -->) claims.
# Fails (exit 1) on missing files / bad frontmatter; only WARNS on links / VERIFY flags.
set -uo pipefail
cd "$(dirname "$0")/.."
FAIL=0

echo "Required files:"
for f in \
  skill/SKILL.md skill/discovery.md skill/access-and-auth.md skill/first-call-correct.md \
  skill/drift.md skill/gecko-surf-power-path.md \
  skill/apis/helius.md skill/apis/jupiter.md skill/apis/clmm.md \
  agents commands rules install.sh README.md SUBMISSION.md LICENSE; do
  if [ -e "$f" ]; then printf '  \033[32m✓\033[0m %s\n' "$f"; else printf '  \033[31m✗ missing: %s\033[0m\n' "$f"; FAIL=1; fi
done

echo "SKILL.md frontmatter:"
for k in "name:" "description:" "user-invocable:"; do
  if head -12 skill/SKILL.md | grep -q "$k"; then printf '  \033[32m✓\033[0m %s\n' "$k"; else printf '  \033[31m✗ frontmatter missing %s\033[0m\n' "$k"; FAIL=1; fi
done

echo "Internal link targets (.md referenced under skill/):"
miss=0
for ref in $(grep -rEoh '[A-Za-z0-9_./-]+\.md' skill/ | sed 's#.*/##' | sort -u); do
  find . -name "$ref" -not -path './.git/*' | grep -q . || { printf '  \033[33m⚠ link target not found: %s\033[0m\n' "$ref"; miss=1; }
done
[ "$miss" -eq 0 ] && printf '  \033[32m✓\033[0m all referenced .md targets exist\n'

echo "Unverified claims to pin before publish (<!-- VERIFY -->):"
if grep -rn 'VERIFY' skill/ >/dev/null 2>&1; then
  grep -rn 'VERIFY' skill/ | sed 's#^#  ⚠ #'
else
  printf '  \033[32m✓\033[0m none\n'
fi

echo ""
[ "$FAIL" -eq 0 ] && echo "validate: OK" || echo "validate: FAILED"
exit $FAIL
