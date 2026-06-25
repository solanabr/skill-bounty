---
description: "Review tokenomics against 2026 Solana ecosystem benchmarks"
---

# /tokenomics-review

Analyze token allocation, vesting, liquidity, treasury, and governance.

## Purpose

Produce tokenomics risk report with actionable recommendations.

## Inputs

**Required:** allocation breakdown (team, investors, treasury, community, liquidity)
**Optional:** vesting months, cliff, TGE unlock, governance status, YAML profile

## Outputs

- Risk Score (0–100) and tier
- Centralization, Liquidity, Treasury, Vesting, Sustainability analysis
- Benchmark comparison
- Recommendations
- Disclaimer (not investment/legal advice)

## Workflow

1. Load [modules/tokenomics/SKILL.md](../skill/modules/tokenomics/SKILL.md)
2. Run `python skill/scripts/score_tokenomics.py <profile>`
3. Reference [tokenomics-benchmarks.md](../skill/references/tokenomics-benchmarks.md)

## Example

```
/tokenomics-review
Team 18% | Investors 20% | Treasury 15% | Community 32% | Liquidity 10%
Vesting: 24mo, 6mo cliff | Multisig: yes | Utility: agent execution fees
```

## Edge Cases

- **No token**: Advise on equity-only path; skip allocation analysis
- **Token already live**: Focus on investor perception and mitigation
