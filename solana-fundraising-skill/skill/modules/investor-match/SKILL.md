---
name: investor-match
description: Match and rank Solana startups with verified crypto investors. Use when finding investors, building target lists, or planning outreach.
---

# Investor Matching Engine

## Workflow

1. Confirm stage, sector, target raise, geography
2. Run `python skill/scripts/match_investors.py <profile.yaml> --top 15`
3. Cross-reference [investors/investors.json](../../../investors/investors.json) — **never invent investors**
4. Rank results, explain fit, generate outreach angles
5. Remind founder to verify thesis via `source_url`

## Match Weights

| Factor | Weight |
|--------|--------|
| Stage fit | 35% |
| Sector fit | 25% |
| Solana alignment | 20% |
| Check size fit | 10% |
| Geography | 10% |

## Required Outputs

- Ranked investor list with fit scores
- Fit reasons per investor
- Outreach angle per top match
- Verification disclaimer

## Outreach Angle Guidelines

- Reference specific portfolio overlap
- Lead with traction metric or live product fact
- One clear ask (15-min call, intro, demo)
- No buzzwords or fake urgency

## Edge Cases

- **Target raise unknown**: Rank by stage/sector; note check size unverified
- **Non-Solana project**: Deprioritize high Solana focus funds; disclose mismatch
- **Series B+ on seed metrics**: Warn about stage mismatch
