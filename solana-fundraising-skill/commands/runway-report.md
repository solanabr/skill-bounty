---
description: "Analyze treasury, burn, revenue, and runway"
---

# /runway-report

Calculate runway and provide funding and treasury recommendations.

## Purpose

Runway analysis with risk tier and allocation suggestions.

## Inputs

**Required:** treasury USD, monthly burn USD
**Optional:** monthly revenue, headcount, YAML profile

## Outputs

- Runway (months)
- Risk Assessment
- Funding Recommendations
- Treasury Allocation Suggestions
- Disclaimer (not financial advice)

## Workflow

1. Load [modules/runway/SKILL.md](../skill/modules/runway/SKILL.md)
2. Run `python skill/scripts/analyze_runway.py <profile>` or CLI flags

## Example

```
/runway-report
Treasury: $850K | Burn: $95K/mo | Revenue: $8.5K/mo | Headcount: 8
```

## Edge Cases

- **Revenue exceeds burn**: Note surplus; still model growth capital needs
- **Token-heavy treasury**: Separate volatile assets from operating stables
