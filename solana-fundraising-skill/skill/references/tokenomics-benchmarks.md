# Solana Tokenomics Benchmarks (2026)

Reference standards for seed-stage Solana projects. Deviations trigger warnings in the tokenomics engine.

## Allocation Norms (Seed)

| Bucket | Typical Range | Flag If |
|--------|---------------|---------|
| Team | 15–20% | >20% |
| Investors | 15–25% | >30% at seed |
| Treasury | 10–20% | <10% |
| Community/Rewards | 15–35% | <10% |
| Liquidity | 5–15% | <5% |

## Vesting Norms

| Parameter | Seed Standard |
|-----------|---------------|
| Team vesting | 24–48 months |
| Investor vesting | 12–24 months |
| Cliff | 6–12 months |
| TGE team unlock | ≤10% |

## Liquidity

- Document launch liquidity source (protocol-owned or MM)
- Avoid large unlocks at TGE without liquidity depth plan
- Prefer gradual emissions aligned with product milestones

## Treasury

- Multisig required (Squads or equivalent)
- Published treasury policy in data room
- 6+ months operating runway in stables pre-raise

## Governance

- Clear upgrade authority and timelock disclosure
- Avoid opaque admin keys on mainnet

## Utility

Token must have non-speculative utility tied to product:
- Fee discounts, staking for access, governance over protocol params
- Avoid "governance only" at seed without revenue path

Run: `python skill/scripts/score_tokenomics.py <profile.yaml>`
