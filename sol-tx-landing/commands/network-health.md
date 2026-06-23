---
description: "Quick live snapshot of current Solana network congestion: recent TPS and a same-cluster fee baseline, to contextualize whether a landing problem is local (your fee/CU sizing) or global (the whole network is busy)."
---

You are pulling a **live** congestion snapshot, not estimating from memory. Verified against
`api.mainnet-beta.solana.com` before being written here.

## Usage

```
/network-health [--rpc <url>]
```

## Step 1: Recent performance samples (real TPS)

```bash
RPC_URL="${RPC_URL:-https://api.mainnet-beta.solana.com}"

curl -s "$RPC_URL" -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getRecentPerformanceSamples","params":[5]}' -o /tmp/perf.json
```

Verified response shape (most recent 60-second samples first):
```json
{"result":[{"numNonVoteTransactions":99330,"numSlots":143,"numTransactions":201092,"samplePeriodSecs":60,"slot":427354484}, ...]}
```

## Step 2: Compute TPS and average slot time

**With `jq`:**
```bash
jq -r '.result[] | "slot \(.slot): \((.numTransactions / .samplePeriodSecs) | floor) tx/s total, \((.numNonVoteTransactions / .samplePeriodSecs) | floor) tx/s non-vote, \((.samplePeriodSecs / .numSlots) | (. * 1000 | floor) / 1000)s/slot"' /tmp/perf.json
```

**Without `jq`:**
```bash
grep -o '"numNonVoteTransactions":[0-9]*\|"numSlots":[0-9]*\|"numTransactions":[0-9]*\|"samplePeriodSecs":[0-9]*\|"slot":[0-9]*' /tmp/perf.json
```
(then compute `numTransactions / samplePeriodSecs` per sample manually - less convenient, prefer `jq` here)

## Step 3: Interpret

- **Non-vote TPS** is the more useful figure than total TPS - vote transactions are constant
  background traffic from validators and don't reflect user-facing congestion.
- **Slot time meaningfully above ~0.4-0.5s** (i.e. `samplePeriodSecs / numSlots` rising) suggests
  network-wide slowdown, not just fee-market pressure - this affects *everyone's* landing odds,
  not just under-priced transactions.
- Use this as **context**, not a verdict: high non-vote TPS alone doesn't mean your specific
  transaction will fail - pair it with [/optimize-fees](optimize-fees.md) on your actual target
  accounts to get an actionable number, since congestion concentrates on specific hot
  accounts/programs more than it spreads evenly across the whole network.

## When this command is most useful

- A user reports landing problems and you want to rule in/out "is the whole network struggling
  right now" before diving into per-transaction fee tuning.
- Deciding whether a feature launch should be delayed/throttled because current network
  conditions are already strained.
- Sanity-checking an unusually high `/optimize-fees` recommendation - if non-vote TPS is also
  unusually high, the fee number is reflecting real congestion, not a fluke in the sample window.
