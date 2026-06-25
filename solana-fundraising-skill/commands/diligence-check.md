---
description: "Generate investor due diligence readiness report"
---

# /diligence-check

Review team, product, metrics, financials, security, legal, roadmap, community, partnerships.

## Purpose

Produce PASS/WARNING/CRITICAL findings and prioritized remediation.

## Inputs

**Required:** available documents list, key metrics
**Optional:** YAML profile with data_room.documents

## Outputs

- Findings by category with status
- Missing Documents
- Investor Concerns
- Required Next Steps

## Workflow

1. Load [modules/diligence/SKILL.md](../skill/modules/diligence/SKILL.md)
2. Run readiness and data room scripts
3. Manual review of categories not covered by scripts
4. Be brutally honest — what would block a partner meeting?

## Example

```
/diligence-check
Docs: pitch deck, demo, cap table | No audit | Multisig treasury | 8 FTE
```

## Edge Cases

- **Stealth**: Mark unavailable items WARNING with timeline
- **Protocol handling funds**: Security CRITICAL if no audit scheduled
