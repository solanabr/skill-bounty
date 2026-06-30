# Production Runbook

Use this reference when the user asks for a monitoring bot, scheduled review, treasury workflow, production setup, or "FAANG-grade" operational quality.

## Production Standard

The skill should behave like an operations runbook, not a trading signal engine:

- Every recommendation states data freshness, source, and missing fields.
- Every alert has an owner action and a reason to wake a human.
- Every automated workflow has a dry-run mode and a human approval boundary.
- Any execution request should pause execution until the user gives explicit human approval before execution.
- Never ask for private keys, seed phrases, or keypair files.
- Every calculation is reproducible from fixture-like inputs.
- Every protocol-specific claim links back to primary docs or source notes.

## LP Golden Signals

Adapt production monitoring discipline to LP operations:

| Signal | LP equivalent | Example alert |
| --- | --- | --- |
| Latency | Data freshness and review delay | pool state older than selected freshness budget |
| Traffic | Swap/fee activity through the position | fees stop growing over review interval |
| Errors | Failed data fetches, invalid ticks/bins, stale quotes | SDK/RPC mismatch or tick spacing validation failure |
| Saturation | RPC/API rate limit, wallet position count, alert volume | review queue exceeds operator capacity |

## Runbook Template

```markdown
## Symptom
What changed?

## Impact
Is the position out of range, near boundary, stale, or one-sided?

## Checks
- Current price/tick/bin and data timestamp:
- Position lower/upper range:
- Fee/reward growth:
- Token inventory:
- Estimated IL:
- Rebalance cost:
- RPC/API/SDK source:

## Safe Response
- No transaction:
- Harvest-only:
- Widen:
- Recenter:
- Exit/migrate:

## Escalation
- Human approval required:
- Fresh data required:
- What would change the decision:
```

## Failure Modes

- Stale pool state: downgrade recommendation to "needs fresh data".
- Tick/bin mismatch: stop and request protocol-specific pool metadata.
- Missing inventory: do not recommend rebalance size.
- Negative net context: do not add liquidity without a thesis review.
- Alert spam: widen thresholds or lower review cadence before adding automation.
- RPC/API failures: retry with backoff; do not infer position state from partial data.

## Change Management

- Keep read-only reviews separate from execution.
- Require a transaction preview before any signed transaction.
- Require human approval before any transaction.
- Include rollback/exit criteria before changing a range.
- Record the exact inputs used for each memo so later reviews can compare drift.
