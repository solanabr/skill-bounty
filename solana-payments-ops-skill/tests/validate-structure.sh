#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

required_files=(
  "README.md"
  "LICENSE"
  "install.sh"
  "CLAUDE.md"
  "skill/SKILL.md"
  "skill/payment-architecture.md"
  "skill/solana-pay.md"
  "skill/stablecoin-reconciliation.md"
  "skill/wallet-risk-triage.md"
  "skill/incident-response.md"
  "skill/treasury-ops.md"
  "skill/references.md"
  "agents/payments-ops-architect.md"
  "agents/payment-risk-analyst.md"
  "commands/payment-readiness.md"
  "commands/reconcile-payments.md"
  "commands/wallet-risk-review.md"
  "rules/payment-safety.md"
  "examples/launch-readiness-output.md"
  "examples/wallet-risk-output.md"
  "tests/validate-structure.sh"
)

for file in "${required_files[@]}"; do
  if [ ! -f "$ROOT/$file" ]; then
    printf 'Missing required file: %s\n' "$file" >&2
    exit 1
  fi
done

if [ ! -s "$ROOT/skill/SKILL.md" ]; then
  printf 'skill/SKILL.md is empty\n' >&2
  exit 1
fi

if ! grep -q "MIT License" "$ROOT/LICENSE"; then
  printf 'LICENSE does not contain MIT License text\n' >&2
  exit 1
fi

bad_exec=0
while IFS= read -r file; do
  rel="${file#$ROOT/}"
  case "$rel" in
    install.sh|tests/validate-structure.sh)
      ;;
    *)
      printf 'Unexpected executable file: %s\n' "$rel" >&2
      bad_exec=1
      ;;
  esac
done < <(find "$ROOT" -path "$ROOT/.git" -prune -o -type f -perm -111 -print)
if [ "$bad_exec" -ne 0 ]; then
  exit 1
fi

if grep -RInE 'https?://(example\.com|localhost)|REPO_URL|PUBLIC_LINK|<repo-url>|TODO placeholder|YOUR_' "$ROOT" --exclude-dir=.git --exclude='validate-structure.sh'; then
  printf 'Placeholder URL or placeholder token found\n' >&2
  exit 1
fi

if find "$ROOT" -path "$ROOT/.git" -prune -o -type f -size +1M -print | grep -q .; then
  printf 'Unexpected large file found\n' >&2
  find "$ROOT" -path "$ROOT/.git" -prune -o -type f -size +1M -print >&2
  exit 1
fi

printf 'Validation passed for %s\n' "$ROOT"
