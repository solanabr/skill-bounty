# Calibration Scoring — Is the Agent Actually Any Good?

The differentiator. Identity/reputation systems tell you *who* an agent is and what others *say* about
it. This scores the agent's **recorded convictions against real outcomes**, benchmarked against the
market — without placing a trade.

Reference: [`src/calibration.ts`](../src/calibration.ts). Runnable: [`examples/score-a-real-market/run.ts`](../examples/score-a-real-market/run.ts) (`npm run score`).

## The key separation: fetching ≠ scoring

`src/calibration.ts` is **pure**: no network, no clock, no randomness. It runs anywhere on a
resolved-outcomes dataset. Fetching the outcomes (Jupiter Predict, geo-blocked) is a *separate* module
([jupiter-predict-adapter.md](jupiter-predict-adapter.md)). That is what lets the read-only scoring path
run globally with **no geo-restricted call**.

## Inputs

Each scored item:

```ts
interface ScoredDecision {
  pAgentYes: number;   // agent's probability of YES (side-normalized: "no" view → 1 - conviction)
  pMarketYes: number | null;  // market-implied probability at decision time, or null if not captured
  outcomeYes: 0 | 1;   // realized outcome (1 = resolved YES)
}
```

`toScoredDecision({ side, conviction, marketYesPriceUsdMicro, result })` builds this, normalizing a
"no" view to a YES-probability and mapping micro-USD price to a probability.

## Metrics

| Metric | Meaning | Good |
|--------|---------|------|
| **Brier (agent)** | mean `(pAgentYes - outcome)²` | lower; 0 = perfect |
| **Brier (market)** | same over market-implied probs | benchmark |
| **Edge over market** | `brierMarket - brierAgent` | **> 0 ⇒ agent beat the market** |
| **Brier skill score** | `1 - brierAgent / 0.25` (vs 0.5 baseline) | 1 = perfect, 0 = no skill |
| **Hit rate** | fraction where the more-likely side matched | higher |
| **Track record (Sharpe)** | per-bet mean return / std, betting the agent's side at the market price | higher; `null` if < 2 decisions or zero variance |
| **Reliability bins** | observed YES frequency vs stated conviction per bucket | observed ≈ predicted ⇒ honest convictions |

### Why Brier and edge-over-market
A Brier score rewards being **calibrated**, not just directional — a confident wrong call is punished
more than a hedged one. Comparing the agent's Brier to the **market-implied** Brier over the same
events isolates skill from luck: the market price is the crowd's probability, so beating it is the
real claim.

### The track-record (Sharpe) model
Treat each resolved decision as a unit-stake bet on the agent's side at the market-implied price,
settling winners at $1: return `= 1/price - 1` if right, `-1` if wrong. This places **no trade** — it
uses the observed market price as a hypothetical entry to express performance in risk-adjusted terms.
Degenerate prices (0 or 1) carry no tradable edge and contribute zero return.

## Example output (REAL outcomes, illustrative outcome-blind agent)

```
OUTCOMES: REAL Jupiter Predict resolutions
agent decisions: ILLUSTRATIVE & OUTCOME-BLIND (convictions from sha256(marketId), never the result)

REAL — agent probabilities vs real outcomes
  Brier (agent)        0.2571
  Brier skill score    -0.0283
  Hit rate             60.7%

Market-relative (needs decision-time price)
  Edge over market     n/a
  Brier (market)       n/a
  Track record (Sharpe n/a)
```

> **Real vs illustrative.** Outcomes are **real** — 89 resolved Jupiter Predict markets reduced from a
> live GB-region capture (see [jupiter-predict-adapter.md](jupiter-predict-adapter.md)). The agent ledger
> is **outcome-blind**: convictions derive from `sha256(marketId)`, never the result, so a skill score
> near 0 is the expected honest outcome and nothing is cherry-picked.
>
> **Why market metrics may be n/a.** `edgeOverMarket`, `brierMarket`, and `sharpe` need the
> *decision-time* market price. A resolved market's price has collapsed to its settlement value
> (0 or 1 = the outcome), so feeding it in would make the market a perfect oracle and fabricate the
> agent's edge. `scoreCalibration` computes market-relative metrics only over decisions with a real
> decision-time price; missing prices stay excluded. Capture OPEN-market snapshots before resolution to
> populate them.

## Guardrails
- Probabilities are validated to `[0,1]`; `outcomeYes` to `{0,1}`. Bad input throws, never silently scores.
- Reliability bins only report buckets that contain decisions (no fabricated zero-count rows).
- A single decision yields `sharpe = null` (risk is undefined with n < 2) — don't report a Sharpe of 0.
