# Emission Curves & Inflation Design

## Core principle

Emissions must never exceed the protocol's value capture rate long-term.
**If emissions > fees + revenue → death spiral.**

## Emission models

### 1. Fixed supply (no new emissions)
- Total supply minted at genesis, no inflation
- Best for: Meme coins, simple utility tokens, payment tokens
- Risk: No mechanism to reward future contributors

### 2. Inflationary with decay (Solana model)
- Starts high (e.g. 8%), decays to a long-run floor (e.g. 1.5%)
- Best for: PoS networks, staking-heavy protocols
- Formula: `rate_year_n = floor + (initial - floor) × decay^n`

### 3. Emission schedule (fixed buckets over time)
- Total emissions budgeted per year from an ecosystem/rewards pool
- Best for: DeFi protocols, liquidity mining, grant programs
- Example: 20% of supply emitted over 4 years, halving annually

### 4. Demand-driven (ve-tokenomics)
- Emissions directed by veToken votes (Curve model)
- Best for: DEXes, lending markets with gauge systems
- Complexity: High — only use if you have multiple pools/markets

## Staking reward sustainability check

Annual Staking APY = (Annual Emissions to Stakers) / (Staked Supply)

Sustainable if: Protocol Revenue ≥ 20% of Annual Emission Value

**Red flag**: APY > 100% with no protocol revenue = Ponzi dynamic.

## Emission schedule output format

| Year | Ecosystem Emissions | Staking Rewards | Total New Supply | Cumulative % Released |
|---|---|---|---|---|
| Year 1 | 40,000,000 | 20,000,000 | 60,000,000 | 6% |
| Year 2 | 20,000,000 | 15,000,000 | 35,000,000 | 9.5% |
| Year 3 | 10,000,000 | 10,000,000 | 20,000,000 | 11.5% |
| Year 4 | 5,000,000 | 7,000,000 | 12,000,000 | 12.7% |

## Deflationary mechanics (optional)

- **Burn on use**: % of fees burned (reduces supply over time)
- **Buyback and burn**: Protocol uses revenue to buy + burn tokens
- **Buyback and distribute**: Protocol uses revenue to reward stakers

Flag: Burns only matter if fee volume is material. Burning 0.1% of supply per
year when emissions are 5% is net inflationary — be honest about the math.