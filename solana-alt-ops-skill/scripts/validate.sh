#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${root_dir}"

npm test
npm run validate:fixture
bash -n install.sh

for file in \
  skill/SKILL.md \
  skill/architecture.md \
  skill/operations.md \
  skill/transaction-composition.md \
  skill/security.md \
  skill/testing.md \
  skill/observability.md \
  commands/plan-alt.md \
  commands/audit-alt.md \
  agents/alt-operator.md \
  rules/alt-operations.md; do
  test -f "${file}"
done

printf 'Skill repository validation passed.\n'
