---
name: fundraising-readiness
description: Score Solana startup fundraising readiness using deterministic 100-point framework. Use when assessing if a founder is ready to raise, needs readiness score, or asks about fundraising preparedness.
---

# Fundraising Readiness Engine

## Workflow

1. Load founder profile from context or interview for missing fields
2. Run `python skill/scripts/score_readiness.py <profile.yaml>`
3. Present score breakdown per [scoring-rubrics.md](../../references/scoring-rubrics.md)
4. Add honest VC commentary — challenge weak evidence
5. Output using [output-templates.md](../../references/output-templates.md)

## Scoring Weights (Fixed)

| Category | Max |
|----------|-----|
| Team | 25 |
| Product | 20 |
| Traction | 20 |
| Tokenomics | 15 |
| Security | 10 |
| Market | 10 |

Scores above 80 are rare. Do not inflate.

## Required Outputs

- Readiness Score (X/100)
- Strengths
- Weaknesses
- Critical Risks
- Recommended Actions
- Next Milestones
- Assumptions disclosed

## Interview Gaps

If profile incomplete, ask bluntly:
- Are founders full-time?
- What works on mainnet today?
- MAU, revenue, TVL — exact numbers?
- Security audit status?
- Why Solana, why now?

## Edge Cases

- **Pre-product**: Expect score below 50; recommend grants/hackathons
- **No token**: Score tokenomics at neutral baseline; clarify round structure
- **Inflated metrics**: Flag on-chain verifiability; investors will check
