# solana-skill-quality-gate

A pre-submit quality gate for Solana skill builders — and a review accelerator for Solana AI Kit maintainers.

## What it does

- **Builders**: audit your skill before submitting (`node scripts/skillqa.mjs audit ./my-skill`)
- **Maintainers**: batch-review hundreds of submissions in seconds (`node scripts/skillqa.mjs batch ./submissions`)
- 6-category scoring (100 points): structure, progressive disclosure, safety, Solana fit, install, docs
- Policy caps for critical findings (prompt injection → max 39, opaque execution → max 29)
- SARIF 2.1.0 output for GitHub Code Scanning
- Evidence-based Solana fit (5 structural signals beyond keyword counting)

## Problem it solves

The Solana AI Kit has hundreds of skill submissions and many open PRs. Builders need a way to self-check before submitting. Maintainers need a fast, deterministic way to triage them. This skill provides both — automated quality/safety assessment so builders submit better skills and maintainers can focus human review on skills that pass the gate.

## Repo

https://github.com/xDzaky/solana-skill-quality-gate

## Verification

```bash
git clone https://github.com/xDzaky/solana-skill-quality-gate
cd solana-skill-quality-gate
npm test           # 50 tests
npm run gate       # self-audit ≥ 90 (scores 100/100)
```

## Key facts

- Zero npm dependencies — single readable .mjs file
- Read-only, no network calls, no script execution, no secret collection
- Self-audit: 100/100
- Node 18/20/22 CI matrix
- Builder-first pre-submit workflow + maintainer review acceleration
- Agent persona + `/review-skill` slash command
- Progressive SKILL.md routing to focused docs
- MIT licensed

## Links

- Repo: https://github.com/xDzaky/solana-skill-quality-gate
- CI: https://github.com/xDzaky/solana-skill-quality-gate/actions
- SUBMISSION.md: https://github.com/xDzaky/solana-skill-quality-gate/blob/main/SUBMISSION.md
- Community Scan Report: https://github.com/xDzaky/solana-skill-quality-gate/blob/main/examples/community-scan-report.md
- SARIF Example: https://github.com/xDzaky/solana-skill-quality-gate/blob/main/examples/bad-skill.sarif
- Batch Report: https://github.com/xDzaky/solana-skill-quality-gate/blob/main/examples/batch-review.md
- Adoption Guide: https://github.com/xDzaky/solana-skill-quality-gate/blob/main/examples/adoption-guide.md
