# Operator Pain Map

Use this reference when explaining why the skill exists or when deciding what to ask before a memo.

## Forum-Backed Pain Points

- CLMM data is not easy to read from raw account notifications. Builders often need SDKs plus tick-array math to recover usable price/range state.
- Out-of-range behavior is frequently misunderstood. Positions can stop accruing swap fees while out of range and become one-sided.
- Raydium CLMM tick spacing is easy to miss. Position ticks must align with the pool fee tier's spacing before opening or changing a position.
- Meteora DLMM users must reason in active bins and bin distributions, not only continuous price ranges.
- Mature CLMM systems show the same operator pattern: LP fees and range mechanics must be explained as active-liquidity operations, not generic yield.

## Product Implications

- Ask for source and freshness of live data before making a strong recommendation.
- Treat SDK/API/RPC state as inputs that can be stale, partial, or mismatched.
- Always report whether the memo is structural analysis or live-state analysis.
- Prefer deterministic memo inputs and fixtures over vague profitability claims.
- Keep execution separate from review. A human should approve any transaction plan.

## Useful Source Threads And Docs

- Solana StackExchange: CLMM price extraction requires tick data and SDK/math.
  https://solana.stackexchange.com/questions/23727/extract-price-from-account-notifications
- Orca FAQ: out-of-range positions stop accruing fees and may become one-sided.
  https://docs.orca.so/support/faqs
- Raydium CLMM docs: liquidity is deposited into tick ranges and earns fees only while in range.
  https://docs.raydium.io/products/clmm
- Raydium CLMM math: tick spacing depends on fee tier and positions must align to spacing.
  https://docs.raydium.io/algorithms/clmm-math
- Meteora docs: DLMM uses discrete bins, active-bin behavior, dynamic fees, and bin-based liquidity.
  https://docs.meteora.ag/get-started
- Uniswap developer docs: concentrated liquidity fees accrue to LPs that provide active liquidity.
  https://developers.uniswap.org/docs/get-started/concepts/fees
