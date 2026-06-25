---
description: "Match and rank verified investors for Solana startups"
---

# /investor-match

Build a ranked investor target list with fit analysis and outreach angles.

## Purpose

Match startup profile against [investors/investors.json](../investors/investors.json). Rank, explain fit, suggest outreach.

## Inputs

**Required:** stage, sector, target raise (USD)
**Optional:** geography, business model, YAML profile

## Outputs

- Top 10–15 ranked investors with fit scores
- Fit reasons per investor
- Outreach angle per top match
- Verification disclaimer

## Workflow

1. Load [modules/investor-match/SKILL.md](../skill/modules/investor-match/SKILL.md)
2. Run `python skill/scripts/match_investors.py <profile> --top 15`
3. Qualitative commentary on top 5 — would a VC partner agree?
4. Never add investors not in database

## Example

```
/investor-match
Stage: seed | Sector: AI, infrastructure | Target: $3M | Location: US
```

## Edge Cases

- **No target raise**: Rank by stage/sector; note check size unverified
- **User names specific fund**: Look up in database only; if absent, say so and suggest verification path
