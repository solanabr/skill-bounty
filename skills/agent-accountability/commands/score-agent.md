---
description: "Score an agent's recorded convictions against real outcomes (Brier, edge-over-market, Sharpe)"
---

You are scoring the agent's calibration against real outcomes — without placing a trade.

## Overview
Run the pure scoring engine over a resolved-outcomes dataset to report Brier score, edge over the
market-implied probability, hit rate, a per-bet Sharpe track record, and reliability bins.

## Steps

1. **Locate the decisions.** The agent's ledger entries (conviction + observed market price + side).

2. **Get the outcomes.**
   - Preferred (real): run the capture once from a permitted (non-US/SK) region —
     `JUP_API_KEY=<key> npm run capture-market` — producing a provenance-stamped fixture.
   - Offline/demo: use the clearly-labeled synthetic sample fixture (the example falls back to it and
     says so). **Never present the sample as a real track record.**

3. **Score.** `npm run score` (or call `scoreCalibration(decisions)` from
   [calibration-scoring.md](../skill/calibration-scoring.md)). The engine is pure — no network, no
   geo-restricted call.

4. **Interpret honestly.**
   - `edge over market > 0` ⇒ the agent beat the market-implied probability on those events.
   - Small n ⇒ treat positive edge as tentative; Sharpe is `null` below 2 decisions.
   - Reliability: observed frequency ≈ stated conviction ⇒ honest convictions.

## Guardrails
- State the data provenance (real capture vs synthetic sample) in the output.
- Validate probabilities `[0,1]` / outcomes `{0,1}`; never silently score bad data.
- Two-strike rule on failures.
