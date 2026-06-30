# Meteora DLMM Reference

Use this when the user is working with Meteora DLMM or bin-based liquidity.

## Core Concepts

- DLMM uses discrete price bins rather than continuous ticks.
- Fees can be dynamic and volatility-aware.
- Swaps within a bin can have zero slippage.
- DLMM supports liquidity strategies and native onchain limit-order style behavior.

## What To Check

- Pair and active bin.
- Bin step.
- User liquidity distribution across bins.
- Strategy shape: spot, curve, bid-ask, single-sided, or custom.
- Fee and reward context.
- Whether user wants passive yield, directional exposure, or inventory conversion.

## Workflow

1. Identify active bin and user bin distribution.
2. Assess whether liquidity is concentrated around active bins or directional.
3. Explain inventory exposure if price moves across bins.
4. Compare dynamic fees/rewards with IL and strategy risk.
5. Draft alert thresholds:
   - active bin leaves user distribution;
   - rewards decay;
   - volatility regime changes;
   - inventory becomes too one-sided.

## Notes

- Do not claim DLMM removes IL. Treat dynamic fees as a possible offset, not a guarantee.
- If live bin data is missing, state that analysis is structural only.
- Meteora docs describe zero-slippage swaps within a bin; do not generalize that to all swaps across multiple bins.
