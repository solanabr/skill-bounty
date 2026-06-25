---
description: "Match grants, accelerators, and hackathons for Solana projects"
---

# /grant-match

Find non-dilutive funding and ecosystem programs.

## Purpose

Rank opportunities from [grants/grants.json](../grants/grants.json) by project fit.

## Inputs

**Required:** stage, category/sector
**Optional:** technical maturity, region, YAML profile

## Outputs

- Ranked grant/accelerator list
- Fit reasons and eligibility notes
- Application considerations
- Deadline verification reminder

## Workflow

1. Load [modules/grants/SKILL.md](../skill/modules/grants/SKILL.md)
2. Run `python skill/scripts/match_grants.py <profile> --top 15`

## Example

```
/grant-match
Stage: pre-seed | Category: AI agents | Region: US | Mainnet beta
```

## Edge Cases

- **Need funding in 30 days**: Flag grants as slow; suggest angels/hackathon prizes
