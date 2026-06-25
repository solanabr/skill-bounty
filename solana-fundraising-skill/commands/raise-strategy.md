---
description: "Fundraising strategy — timing, round structure, and investor sequencing"
---

# /raise-strategy

Plan raise timing, round structure, narrative, and investor sequencing.

## Purpose

Answer "should we raise now?" with evidence-based strategy and 90-day plan.

## Inputs

**Required:** readiness context, runway, stage, target raise
**Optional:** YAML profile, prior raise history

## Outputs

- Raise / wait recommendation
- Round size and instrument suggestion
- Investor sequencing (tier 1 → 2)
- 90-day milestones
- Narrative backbone
- Assumptions disclosed

## Workflow

1. Run readiness + runway scripts
2. Load [modules/strategy/SKILL.md](../skill/modules/strategy/SKILL.md)
3. Cross-reference [solana-fundraising-landscape-2026.md](../skill/references/solana-fundraising-landscape-2026.md)

## Example

```
/raise-strategy
Readiness ~68/100 | Runway 9mo | Seed $3M | AI agents on Solana
```

## Edge Cases

- **Runway <6mo + low readiness**: Bridge/grants first; honest timeline
- **Token live**: Legal review before institutional process
