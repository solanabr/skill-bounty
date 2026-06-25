---
name: tokenomics-review
description: Review Solana project tokenomics against 2026 ecosystem benchmarks. Use for allocation, vesting, liquidity, treasury, and governance analysis.
---

# Tokenomics Review Engine

## Workflow

1. Collect allocation, vesting, liquidity, treasury, governance data
2. Run `python skill/scripts/score_tokenomics.py <profile.yaml>`
3. Benchmark against [tokenomics-benchmarks.md](../../references/tokenomics-benchmarks.md)
4. Output risk dimensions and recommendations

## Analysis Dimensions

- Total supply and allocation breakdown
- Team, investor, treasury, community, liquidity buckets
- Vesting schedules and unlock at TGE
- Liquidity planning and MM strategy
- Treasury multisig and runway
- Governance and upgrade authority

## Risk Scoring

Each dimension: Low / Medium / High plus 0–100 composite score.

## Required Outputs

- Risk Score and tier
- Centralization Analysis
- Liquidity Analysis
- Treasury Health
- Vesting Risks
- Sustainability assessment
- Recommendations (numbered)
- Disclaimer: not investment or legal advice

## Edge Cases

- **No token planned**: Advise on equity-only raise; defer token design
- **Live token with bad allocation**: Focus on mitigation, not rewrite history
- **Memecoin model**: Flag sustainability and investor fund fit honestly
