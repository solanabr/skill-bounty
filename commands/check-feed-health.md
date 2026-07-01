---
description: "Check live health of a Pyth or Switchboard feed against all five safety gates"
---

# Command: /check-feed-health

Checks the live health of a Pyth or Switchboard feed against all five safety gates.

## Usage
```
/check-feed-health --pyth 0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d
/check-feed-health --switchboard <feed-pubkey>
/check-feed-health --pyth <id> --switchboard <pubkey> --reconcile
```

## What it does

Fetches the live feed data from Hermes (Pyth) or on-demand (Switchboard) and runs:
- Staleness check (age vs. standard + liquidation thresholds)
- Confidence ratio (conf/price in bps)
- Status (Trading / not)
- Response quorum (Switchboard: num_success)
- Cross-feed divergence (if both feeds provided)

## Expected output

```
Feed Health Check — SOL/USD
────────────────────────────────────────
Source:       Pyth Network
Feed ID:      0xef0d8b6f...
Price:        $152.43
Confidence:   ±$0.31 (20 bps)         ✅ within 200 bps
Age:          4 seconds               ✅ fresh (std: 60s, liq: 10s)
Status:       Trading                 ✅
Exponent:     -8

Cross-feed (Switchboard):
  Switchboard: $152.38
  Divergence:  0.033%                 ✅ within 1.0%

Overall: ✅ SAFE TO USE
────────────────────────────────────────
```

Or if failing:
```
Feed Health Check — SOL/USD
────────────────────────────────────────
Price:        $152.43
Confidence:   ±$9.80 (643 bps)        ❌ exceeds 200 bps threshold
Age:          73 seconds              ❌ stale for liquidations (max 10s)
Status:       Trading                 ✅

Overall: ❌ DO NOT USE — 2 gate failures
Recommended action: halt operations pending feed recovery
```
