# Expected Output: Orca Near Upper Boundary

Command:

```bash
python3 skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json \
  --format markdown
```

Expected decision shape:

```markdown
## Position Summary
- Protocol: orca
- Pair: SOL/USDC
- Status: in_range
- Monitoring urgency: medium
- Rebalance bias: review_fee_il_tradeoff_before_adding_liquidity

## Range Health
- Nearest boundary: upper
- Range position: 83.6364%
- Distance to lower: 26.9006%
- Distance to upper: 5.2632%

## Fees, Rewards, And IL Context
- Fees: 42.0
- Rewards: 0.0
- Estimated IL: 65.0
- Rebalance cost: 3.0
- Net context: -26.0 (estimated_drag_exceeds_fees_rewards)
```

The agent should not turn this into automatic transaction advice. It should use the output as a structured memo input, then state missing live data, compare hold/harvest/widen/recenter options, and require human approval before execution.
