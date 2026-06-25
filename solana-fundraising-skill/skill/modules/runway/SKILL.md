---
name: runway-analysis
description: Analyze Solana startup treasury, burn, revenue, and runway. Use for funding timing, risk assessment, and treasury allocation guidance.
---

# Runway & Treasury Analyzer

## Workflow

1. Collect treasury balance, monthly burn, revenue, headcount
2. Run `python skill/scripts/analyze_runway.py <profile.yaml>`
3. Output runway months, risk tier, recommendations

## Inputs

- Treasury (SOL + stables in USD)
- Monthly burn
- Monthly revenue
- Headcount (optional)
- Planned hires (optional)

## Required Outputs

- Runway Analysis (months)
- Risk Assessment (Low / Medium / High / Critical)
- Funding Recommendations
- Treasury Allocation Suggestions (operating / reserve / strategic)
- Disclaimer: informational only, not financial advice

## Risk Thresholds

| Runway | Risk |
|--------|------|
| 18+ months | Low |
| 12–18 months | Medium |
| 6–12 months | High |
| <6 months | Critical |

## Treasury Guidance

- 6+ months operating expenses in stables
- Avoid speculative positions pre-raise
- Document policy for investor data room
- Consider Solana ecosystem grant bridge if runway critical

## Edge Cases

- **Revenue covers burn**: Note infinite runway; still plan raise for growth
- **Token treasury**: Separate operating stables from token holdings; disclose volatility
- **Bear market**: Stress-test 30% burn reduction scenario
