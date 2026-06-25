# Fundraising Readiness Scoring Rubrics

Deterministic 100-point framework. Weights are fixed — do not adjust without disclosing manual override.

## Team (25 points)

| Signal | Points |
|--------|--------|
| Founders full-time | 6 |
| Technical founder | 5 |
| 5+ years domain experience | 5 |
| 2+ years domain experience | 3 |
| Prior exits | 4 |
| Prior crypto experience (no exit) | 2 |
| 2+ key hires | 3 |
| Credible advisors | 2 |

## Product (20 points)

| Signal | Points |
|--------|--------|
| Live product | 8 |
| Beta | 6 |
| Alpha | 4 |
| Prototype | 2 |
| Solana-native architecture | 4 |
| Demo-ready | 3 |
| Open-source components | 2 |
| Codebase security reviewed | 3 |

## Traction (20 points)

| Signal | Points |
|--------|--------|
| 10K+ MAU | 8 |
| 1K+ MAU | 5 |
| 100+ MAU | 2 |
| $50K+/mo revenue | 6 |
| $5K+/mo revenue | 4 |
| Any revenue | 2 |
| $1M+ TVL | 4 |
| $100K+ TVL | 2 |
| 30%+ retention | 2 |

## Tokenomics (15 points)

| Signal | Points |
|--------|--------|
| No token (neutral baseline) | 5 |
| Team allocation ≤20% | 4 |
| Investor allocation 10–25% | 3 |
| Vesting ≥12 months | 3 |
| Clear utility | 3 |
| Liquidity plan | 2 |

## Security (10 points)

| Signal | Points |
|--------|--------|
| Audit completed | 4 |
| Audit scheduled | 2 |
| Bug bounty | 2 |
| Multisig treasury | 2 |
| Incident response plan | 2 |

## Market (10 points)

| Signal | Points |
|--------|--------|
| TAM $1B+ | 3 |
| TAM $100M+ | 2 |
| Clear wedge | 3 |
| Competition assessed | 2 |
| Solana timing fit | 2 |

## Score Interpretation

| Range | Interpretation |
|-------|----------------|
| 0–49 | Not fundable for target stage — build milestones first |
| 50–64 | Early — grants and angels only |
| 65–79 | Seed-ready with targeted outreach |
| 80+ | Rare — requires exceptional evidence across categories |

Run: `python skill/scripts/score_readiness.py <profile.yaml>`
