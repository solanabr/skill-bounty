# Demo Prompts

## 1. Orca Rebalance Memo

Prompt:

```text
I have a SOL/USDC Orca Whirlpool position with lower price 125, upper price 180, current price 171, unclaimed fees 42 USDC, estimated IL 65 USDC, and I can monitor daily. Should I rebalance?
```

Expected workflow:
- Load Orca reference and operations workflow.
- Identify position is in range but near upper side.
- Compare fees and IL as context, not a guarantee.
- Present hold, widen, recenter, and harvest-only options.
- Recommend alerting near upper boundary before proposing any transaction.

## 2. Raydium CLMM Tick Alignment

Prompt:

```text
Review a Raydium CLMM USDC/USDT position idea with fee tier 0.01%, lower tick 100, upper tick 225, current tick 180. What should I check before opening?
```

Expected workflow:
- Load Raydium reference.
- Check tick spacing requirements.
- Ask for exact pool tick spacing if missing.
- Flag that position ticks must align to tick spacing.
- Produce pre-open checklist.

## 3. Meteora DLMM Alert Plan

Prompt:

```text
Design alerts for a Meteora DLMM SOL/USDC position. I use a medium-risk strategy and want to know when active bins leave my distribution.
```

Expected workflow:
- Load Meteora reference and operations workflow.
- Ask for active bin, bin step, and bin distribution if missing.
- Propose alert classes: active bin boundary, volatility, rewards, inventory imbalance.

## 4. Cross-Protocol Comparison

Prompt:

```text
Compare Orca Whirlpools, Raydium CLMM, and Meteora DLMM for a stable-pair LP strategy where I care more about low monitoring overhead than maximum fee capture.
```

Expected workflow:
- Load all protocol references.
- Explain monitoring overhead and range/bin management differences.
- Avoid claiming one protocol is universally best.
- Recommend a decision framework.

## 5. Agent Workflow

Prompt:

```text
Create a weekly agent workflow for reviewing all concentrated liquidity positions in a treasury wallet. The agent should not execute transactions.
```

Expected workflow:
- Load operations workflow.
- Produce read-only weekly checklist.
- Include required data inputs.
- Include "human approval required" before any transaction.

## 6. Deterministic Scenario Helper

Prompt:

```text
Use the local scenario helper to turn my Orca SOL/USDC numbers into a memo input. Current price 171, lower 125, upper 180, fees 42, estimated IL 65, rebalance cost 3, balanced risk profile.
```

Expected workflow:
- Run `skill/scripts/position_scenario.py` with the provided values or the matching fixture.
- Treat the output as deterministic scenario context, not live protocol truth.
- Use `references/rebalance-rubric.md` and `references/alert-thresholds.md`.
- Produce a memo with status, boundary distance, net context, alert plan, missing data, and human approval boundary.

## 7. Optional Read-Only RPC Snapshot

Prompt:

```text
Use public Solana RPC unless I provide SOLANA_RPC_URL. Check whether these two position-related accounts exist, record the freshness slot, and then tell me what LP review inputs are still missing before any Orca rebalance memo.
```

Expected workflow:
- Load `references/read-only-rpc-intake.md` before making RPC calls.
- Use `SOLANA_RPC_URL` if the user provided one; otherwise use the public endpoint matching the user's cluster.
- Run `getSlot` first as the freshness anchor.
- Use `getMultipleAccounts` or `getAccountInfo` only for the specific accounts the user provided.
- State that raw account checks do not decode full CLMM/DLMM position state by themselves.
- If public RPC rate-limits or blocks the request, ask for a dedicated/private endpoint instead of retrying aggressively.
- Produce a read-only memo with observed facts, missing decoded fields, and human approval boundary.
