# Risk Scoring Methodology

## Score Calculation

Each factor contributes 0-25 points to the final score (0-100).

### Token Safety (0-25 points)

| Condition | Points |
|-----------|--------|
| mintAuthority = null AND freezeAuthority = null | 0 |
| mintAuthority != null | +15 |
| freezeAuthority != null | +10 |
| LP not burned AND not locked | +5 |
| Metadata mutable | +3 |

### Holder Distribution (0-25 points)

| Condition | Points |
|-----------|--------|
| Top10 < 30% AND totalHolders > 100 | 0 |
| Top10 30-50% | +5 |
| Top10 50-70% | +10 |
| Top10 > 70% | +20 |
| singleHolderMax > 30% | +5 |
| totalHolders < 20 | +5 |
| Insider wallets detected | +10 |

### Bundle Activity (0-25 points)

| Condition | Points |
|-----------|--------|
| No bundles detected | 0 |
| 1-3 bundles | +5 |
| 4-10 bundles | +10 |
| >10 bundles | +15 |
| Insider bundles (shared payer) | +10 |
| Buy-before-liquidity pattern | +15 |

### Timeline Analysis (0-25 points)

| Condition | Points |
|-----------|--------|
| Normal buy pattern | 0 |
| First buyer bought >1 block before others | +5 |
| Heavy dump within first hour | +10 |
| sellPressure > 2.0 | +10 |
| sellPressure > 5.0 | +15 |
| Liquidity removed within 24h | +20 |

## Output Format

```
🔍 SOLANA TOKEN FORENSICS REPORT
═══════════════════════════════════

Token: DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 (BONK)
Network: Solana Mainnet

━━━ RISK SCORE ━━━
Score: 42/100
Category: MEDIUM_RISK 🟡

Breakdown:
  Token Safety:    8/25  (mint OK, LP locked)
  Holder Risk:    15/25  (top10 = 45%, concentrated)
  Bundle Risk:    12/25  (3 bundles detected)
  Timeline Risk:   7/25  (normal pattern)

━━━ KEY FINDINGS ━━━
✅ Mint authority: revoked (safe)
✅ Freeze authority: revoked (safe)
⚠️ Top 10 holders own 45% of supply
⚠️ 3 bundle transactions detected (slot 12345678)
ℹ️ First buyer: 7gU6...xYz2 (bought 0.3s after liquidity)

━━━ RECOMMENDATION ━━━
MEDIUM RISK — Proceed with caution.
Consider: smaller position size, set stop-loss.
Monitor holder distribution for sudden changes.

Generated: 2026-06-24T12:00:00Z
Engine: solana-token-forensics v1.0.0
```

## False Positive Mitigation

- Bundle detection: require 3+ wallets, not 2 (2 could be coincidence)
- Insider detection: require same payer OR same slot, not just same time
- Dump detection: require 2x+ sell pressure, not just any selling
- LP lock: check known lock programs (e.g., Raydium lock, Meteora vaults)
