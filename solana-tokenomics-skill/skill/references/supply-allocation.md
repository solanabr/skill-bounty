# Supply & Allocation Design

## Core questions to answer first

1. What is the total supply? (Fixed vs. inflationary)
2. What is the target launch FDV? (FDV = price × total supply)
3. Who are the stakeholder groups that need an allocation?

## Standard allocation buckets (2026 best practices)

| Bucket | Typical Range | Notes |
|---|---|---|
| Team & founders | 15–20% | 1yr cliff, 3–4yr vest |
| Investors (seed/strategic) | 10–20% | 6mo cliff, 2–3yr vest |
| Ecosystem / grants | 10–20% | Milestone-gated releases |
| Community / airdrop | 10–20% | See airdrop.md |
| Treasury / DAO | 15–25% | Governed releases |
| Liquidity & market making | 3–8% | Locked in protocol pools |
| Public sale / IDO | 5–15% | Usually immediate or short lock |

**Healthy signal:** No single bucket > 25% at TGE (Token Generation Event).
**Red flag:** Team + investors > 40% unlocked in year 1.

## FDV modeling

FDV = Total Supply × Token Price at Launch

Circulating Supply at TGE = Only unlocked tokens on day 1

Market Cap at TGE = Circulating Supply × Launch Price

**Rule of thumb:** TGE circulating supply should be 10–20% of total supply for
most consumer/DeFi projects. Higher = more sell pressure at launch.

## Common mistakes to flag

- Setting total supply too low (forces fractional pricing, bad UX)
- Setting total supply too high (token appears "cheap," devalues perception)
- No treasury allocation (can't fund future development)
- Liquidity allocation < 3% (launch pool too thin, extreme slippage)

## Output format

Always produce an allocation table like this:

| Stakeholder | % Allocation | Tokens | Cliff | Vest | TGE Unlock |
|---|---|---|---|---|---|
| Team | 18% | 180,000,000 | 12mo | 36mo | 0% |
| Seed investors | 12% | 120,000,000 | 6mo | 24mo | 0% |
| Ecosystem | 15% | 150,000,000 | 0mo | 48mo | 5% |
| Community | 20% | 200,000,000 | — | — | 100% |
| Treasury | 20% | 200,000,000 | — | Governed | 0% |
| Liquidity | 5% | 50,000,000 | — | — | 100% |
| Public sale | 10% | 100,000,000 | — | 6mo | 20% |
| **Total** | **100%** | **1,000,000,000** | | | **~15% TGE** |