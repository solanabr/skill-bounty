# Tokenomics Stress Testing

Before finalizing any tokenomics design, run these 5 stress tests.

## Test 1: Supply shock audit

List every single unlock event for the first 24 months:

| Month | Event | Tokens Unlocking | % of Circulating Supply |
|---|---|---|---|
| M0 (TGE) | Community airdrop + liquidity | 150,000,000 | 15% |
| M6 | Seed investor cliff | 60,000,000 | +5.4% |
| M12 | Team cliff begins | 0 (linear starts) | — |
| M12 | Strategic cliff | 40,000,000 | +3.1% |
| M18 | Ecosystem tranche 1 | 20,000,000 | +1.4% |

**Flag any single month where unlock > 10% of circulating supply.**

## Test 2: Death spiral check

Is protocol sustainable without token price appreciation?
Revenue (fees, subscriptions, etc.) per month: $___

Emissions value per month (tokens × current price): $___
If emissions_value > revenue × 5: HIGH RISK

If emissions_value > revenue × 10: CRITICAL — redesign required

## Test 3: Whale concentration risk

Top 10 holder % of supply at TGE: ___%

If > 40%: High manipulation risk

If > 60%: Critical — consider smaller allocations or vesting redesign

Healthy Gini coefficient for token distribution: < 0.6 at TGE.

## Test 4: Airdrop dump simulation

Assume 60% of airdrop recipients sell within 7 days of TGE.

Sell pressure = 0.6 × airdrop_tokens

Pool depth needed to absorb with < 20% price impact:

Sell pressure ÷ 0.20 = minimum liquidity required

If you can't provide that liquidity at launch, reduce the airdrop size.

## Test 5: 12-month circulating supply projection

Build month-by-month table:

| Month | New Unlocks | Cumulative Circulating | % of Total Supply |
|---|---|---|---|
| 0 | 150M | 150M | 15% |
| 1 | 0 | 150M | 15% |
| ... | | | |
| 12 | 80M (cliffs) | 320M | 32% |
| 24 | 60M | 480M | 48% |

**If circulating supply > 50% of total supply within 12 months: revisit vesting.**

## Output

After running all 5 tests, produce a Risk Report:
TOKENOMICS RISK REPORT
Supply shock risk:   LOW / MEDIUM / HIGH / CRITICAL

Death spiral risk:   LOW / MEDIUM / HIGH / CRITICAL

Concentration risk:  LOW / MEDIUM / HIGH / CRITICAL

Airdrop dump risk:   LOW / MEDIUM / HIGH / CRITICAL

12mo supply risk:    LOW / MEDIUM / HIGH / CRITICAL
Overall:             READY TO LAUNCH / NEEDS REVISION / REQUIRES REDESIGN
Key issues to fix:

[Issue]
[Issue]