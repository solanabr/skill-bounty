# Rebalance Rubric

Use this reference when turning scenario output into a decision memo.

## Inputs Required Before A Recommendation

- Current price, tick, or active bin.
- Position lower and upper range.
- Current token inventory.
- Unclaimed fees and rewards.
- Estimated IL or inventory value delta versus entry.
- Rebalance cost estimate.
- User risk profile and monitoring cadence.
- Market thesis: passive, mean-reversion, directional, or inventory conversion.

## Option Rubric

| Option | When it can fit | Main risk |
| --- | --- | --- |
| Hold | In range, low urgency, thesis unchanged | Fees may not compensate IL or inventory drift |
| Harvest only | Fees are meaningful but range still fits thesis | Does not fix range risk |
| Widen | User wants lower monitoring overhead | Lower capital efficiency |
| Recenter | Current range no longer matches price regime | More transaction cost and timing risk |
| Exit or migrate | Out of range, thesis invalid, or monitoring burden too high | Realizes exposure and may miss future fees |

## Recommendation Standard

The agent may recommend a review path, not guaranteed profit. A good recommendation states:

- current status and urgency;
- why the option fits the stated risk profile;
- what live data is missing;
- what would change the decision;
- whether a human approval memo is required before execution.
