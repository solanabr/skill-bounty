---
description: "Full fundraising preparation workflow — readiness, diligence, strategy"
---

# /fundraise-prepare

Orchestrate end-to-end fundraising preparation for Solana founders.

## Purpose

Produce a complete fundraising readiness package: score, diligence gaps, strategy, and prioritized action plan.

## Inputs

**Required:**
- Project name, stage, sector
- Team composition and commitment
- Product status (idea / prototype / beta / live)
- Traction metrics (users, revenue, TVL — exact numbers)

**Optional:**
- YAML profile (see [examples/profiles/](../examples/profiles/))
- `$CONFIG_DIR/context/fundraising.md`
- Target raise amount and timeline

## Outputs

1. Readiness Score (100-point breakdown)
2. Strengths, Weaknesses, Critical Risks
3. Due diligence gap summary
4. Runway and funding timing recommendation
5. 90-day milestone plan
6. Recommended next commands (`/investor-match`, `/grant-match`, etc.)

## Workflow

1. Read [skill/SKILL.md](../skill/SKILL.md) and [AGENTS.md](../AGENTS.md)
2. Load or build founder profile
3. Run `python skill/scripts/score_readiness.py <profile>`
4. Run `python skill/scripts/analyze_runway.py <profile>`
5. Run `python skill/scripts/audit_data_room.py <profile>`
6. Follow [modules/readiness/SKILL.md](../skill/modules/readiness/SKILL.md)
7. Follow [modules/strategy/SKILL.md](../skill/modules/strategy/SKILL.md)
8. Synthesize unified report per [output-templates.md](../skill/references/output-templates.md)

## Example

```
/fundraise-prepare

Project: AgentFlow — Solana AI agent payments
Stage: Seed, targeting $3M
Traction: 2,400 MAU, $8.5K MRR, beta on mainnet
Runway: $850K treasury, $95K/mo burn
```

## Edge Cases

- **Missing metrics**: Interview for gaps; disclose assumptions in output
- **Score below 50**: Recommend grants and milestones before VC outreach
- **Runway critical**: Prioritize bridge options in action plan
