# Alert Thresholds

Use this reference when designing monitoring alerts for LP positions.

## Default Risk Profiles

| Risk profile | Warning zone | Escalation zone | Intended user |
| --- | ---: | ---: | --- |
| conservative | within 35% of range width | within 20% of range width | treasury, passive LP, low monitoring capacity |
| balanced | within 25% of range width | within 10% of range width | weekly/daily operator |
| active | within 15% of range width | within 5% of range width | high-touch LP or bot-assisted operator |

## Required Alerts

- Current price, tick, or bin approaches either boundary.
- Position exits range or active bin leaves distribution.
- Fees or rewards stop growing over the selected review interval.
- Estimated IL crosses the user's loss budget.
- Rebalance transaction cost exceeds the expected incremental fee benefit.
- Token inventory becomes materially one-sided versus the user's thesis.

## Protocol Notes

- Orca and Raydium range alerts should be expressed in price or tick terms depending on the user's data.
- Raydium opening/change alerts must include tick-spacing validation.
- Meteora alerts should track active bin movement relative to the user's bin distribution.

## Safety Rules

- Alerts are review triggers, not execution permission.
- Rebalance execution requires a separate transaction plan and human approval.
- If live data is stale, downgrade the recommendation to "needs fresh data".
