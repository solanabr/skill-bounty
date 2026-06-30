# Liquidity Operations Workflow

Use this for cross-protocol position reviews, rebalances, and alert plans.

## Position Health Checklist

- Protocol and pool.
- Current price, tick, or active bin.
- Position lower and upper range.
- In-range status.
- Distance to lower and upper boundary.
- Current token inventory.
- Unclaimed fees and rewards.
- Estimated IL versus initial deposit.
- Rebalance transaction costs.
- User risk profile and time horizon.

## Decision Memo Template

```markdown
## Position Summary
- Protocol:
- Pair:
- Current price/bin:
- Range:
- Status:

## Range Health
- In range:
- Lower-bound distance:
- Upper-bound distance:
- Monitoring urgency:

## Fees, Rewards, And IL Context
- Unclaimed fees:
- Rewards:
- Estimated IL:
- Net context:

## Rebalance Options
1. Hold current range
2. Widen range
3. Recenter/narrow range
4. Harvest only
5. Exit or migrate

## Recommendation
- Best next action:
- Why:
- What would change the decision:

## Assumptions And Missing Data
```

## Alert Design

Read `alert-thresholds.md` for risk-profile-specific thresholds.

Default alerts:
- price within 10% of either range boundary;
- price exits range;
- fees stop growing over a chosen interval;
- reward APR changes materially;
- IL exceeds a user-defined threshold;
- rebalance cost exceeds expected fee benefit.

## Safety Rules

- Never recommend a rebalance without stating assumptions.
- Never present estimated fee APR as guaranteed yield.
- Never hide IL or inventory concentration.
- Always distinguish "needs live data" from "can infer from provided inputs."
- Use `rebalance-rubric.md` before recommending hold, harvest-only, widen, recenter, exit, or migrate.
- Do not claim one protocol is universally best; compare fit to monitoring capacity, data availability, and strategy goals.
