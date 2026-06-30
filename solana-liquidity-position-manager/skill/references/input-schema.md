# Input Schema

Use this reference when the user asks what data is needed, when inputs are incomplete, or before producing a rebalance memo.

## Core Position Fields

Required for every position review:

| Field | Description |
| --- | --- |
| `protocol` | `orca`, `raydium`, or `meteora` |
| `pair` | Token pair, such as `SOL/USDC` |
| `current_price` or `active_bin` | Current price for CLMM ranges, active bin for DLMM positions |
| `lower_bound` | Lower price, tick, or bin |
| `upper_bound` | Upper price, tick, or bin |
| `position_timestamp` | When the data was observed |
| `risk_profile` | Conservative, balanced, aggressive, or user-defined |

Required for fee-versus-IL context:

| Field | Description |
| --- | --- |
| `current_token_inventory` | Current token A and token B amounts |
| `unclaimed_fees` | Unclaimed fee value or token amounts |
| `unclaimed_rewards` | Rewards, if the protocol exposes them |
| `estimated_il` | User-provided or tool-estimated impermanent-loss context |
| `rebalance_cost` | Estimated transaction, slippage, and operational cost |

Optional but useful:

| Field | Description |
| --- | --- |
| `position_address` | NFT/account/address for traceability |
| `pool_address` | Pool identifier |
| `fee_tier` | Pool fee tier |
| `time_horizon` | Review horizon for alerts and rebalance choices |
| `monitoring_cadence` | How often the user or agent can review |
| `capital_usd` | Position value for alert materiality |

## Protocol-Specific Fields

### Orca Whirlpools

Required for precise range review:

- current pool price;
- lower tick or lower price;
- upper tick or upper price;
- tick spacing if converting proposed prices to ticks;
- token inventory;
- unclaimed fees and rewards.

If tick spacing is missing, do not claim a proposed tick range is valid.

### Raydium CLMM

Required before recommending opening or changing a position:

- current tick or price;
- pool fee tier;
- pool tick spacing;
- lower tick;
- upper tick;
- token inventory;
- unclaimed fees and rewards.

If tick spacing is missing or lower/upper ticks do not align to spacing, produce a pre-open checklist instead of a recommendation.

### Meteora DLMM

Required for bin-based review:

- active bin;
- bin step;
- lower bin;
- upper bin;
- current bin distribution;
- token inventory;
- unclaimed fees and rewards.

If active bin or bin distribution is stale, downgrade to needs-fresh-data mode before sizing any recenter or widen action.

## Missing-Input Behavior

When required fields are missing:

1. State which fields are missing.
2. Explain why each missing field matters.
3. Avoid exact rebalance sizing.
4. Offer a safe memo template or scenario-helper command.
5. If data is stale, ask for fresh price, active bin, range bounds, inventory, fees, and timestamp.

## Normalized Review Object

Use this shape when asking the user or another tool for structured input:

```json
{
  "protocol": "orca",
  "pair": "SOL/USDC",
  "current_price": 171,
  "lower_bound": 125,
  "upper_bound": 180,
  "position_timestamp": "2026-06-29T10:00:00Z",
  "risk_profile": "balanced",
  "current_token_inventory": {
    "token_a": "SOL",
    "token_a_amount": 12.4,
    "token_b": "USDC",
    "token_b_amount": 840
  },
  "unclaimed_fees": 42,
  "unclaimed_rewards": 0,
  "estimated_il": 65,
  "rebalance_cost": 3,
  "monitoring_cadence": "daily"
}
```

## Output Rule

If the normalized object lacks inventory, fees, rewards, current price or active bin, or current timestamp, the output must stay at checklist or dry-run memo level. Do not recommend exact transaction sizes.
