# Raydium CLMM Reference

Use this when the user is working with Raydium concentrated liquidity positions.

## Core Concepts

- Liquidity is deposited into price ranges represented by ticks.
- Positions earn fees only when current price is in range.
- Tick spacing is set by fee tier.
- Position lower and upper ticks must align to tick spacing.

## What To Check

- Pool and fee tier.
- Tick spacing.
- Position lower and upper ticks.
- Current tick or price.
- Fee growth and unclaimed fees.
- Reward schedules, if any.
- Whether Token-2022 caveats apply.

## Workflow

1. Confirm tick alignment.
2. Assess in-range status.
3. Estimate distance to range boundaries.
4. Identify fee tier and whether range width matches pair volatility.
5. Draft a rebalance memo with:
   - current state;
   - alternatives;
   - expected monitoring burden;
   - risks and missing data.

## Notes

- Raydium docs state CLMM positions earn fees only when price is in range.
- Do not recommend opening a position before verifying fee tier, initial price, and tick alignment.
- Raydium CLMM math uses sqrt-price and tick-lattice concepts; avoid hand-waving calculations when the user asks for tick-level precision.
