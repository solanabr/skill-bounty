# Full Demo Outputs

These examples show the expected shape of agent responses after loading `skill/SKILL.md` and the relevant references. They are not live protocol data, trading advice, or transaction instructions.

## 1. Orca Near Upper Range

Prompt:

```text
I have a SOL/USDC Orca Whirlpool position with lower price 125, upper price 180, current price 171, unclaimed fees 42 USDC, estimated IL 65 USDC, and rebalance cost 3 USDC. Should I rebalance?
```

Expected output:

```markdown
## Position Summary

Protocol: Orca Whirlpools
Pair: SOL/USDC
Status: in range, near the upper side of the range
Current price: 171
Range: 125-180

## Range Health

The position is still active because current price is inside the range. The upper boundary is the nearest boundary, so the next operational risk is price moving above 180 and the position becoming one-sided.

## Fees, Rewards, And IL Context

Known inputs:
- unclaimed fees: 42 USDC
- estimated IL: 65 USDC
- estimated rebalance cost: 3 USDC

Net context from provided numbers is 42 - 65 - 3 = -26 USDC. That does not prove the position is bad, but it means fees do not currently offset the supplied IL plus rebalance cost estimate.

## Rebalance Options

- Hold: reasonable if the user expects price to stay inside range and can monitor frequently.
- Harvest-only: reasonable if fees are worth collecting but range remains acceptable.
- Widen: reduces out-of-range risk but may lower capital efficiency.
- Recenter: only after fresh price, inventory, slippage, and fee data confirm the cost is justified.

## Alert Plan

- Medium urgency now.
- Alert if price moves closer to 180.
- Alert immediately if price exits above 180.

## Assumptions And Missing Data

Missing: current token inventory, position value, reward data, pool fee tier, timestamp, and live pool state.

## Next Actions

Do not execute a rebalance yet. Refresh position data, calculate current inventory and unclaimed rewards, then produce a dry-run transaction preview. Any execution requires explicit human approval.
```

## 2. Raydium Tick-Spacing Review

Prompt:

```text
Review a Raydium CLMM USDC/USDT position idea with fee tier 0.01%, lower tick 100, upper tick 225, current tick 180. What should I check before opening?
```

Expected output:

```markdown
## Position Summary

Protocol: Raydium CLMM
Pair: USDC/USDT
Current tick: 180
Proposed ticks: 100-225
Fee tier: 0.01%

## Range Health

The proposed range contains the current tick, but opening readiness cannot be confirmed until the pool tick spacing is known.

## Pre-Open Checks

- Confirm the exact Raydium CLMM pool address.
- Confirm fee tier and tick spacing from the pool.
- Verify lower tick 100 aligns to tick spacing.
- Verify upper tick 225 aligns to tick spacing.
- Confirm current token inventory and target deposit ratio.
- Estimate transaction cost and slippage.

## Assumptions And Missing Data

Missing: pool address, tick spacing, current token inventory, and timestamp.

## Next Actions

Do not recommend opening the position yet. Ask for the pool tick spacing or fetch current pool metadata, then validate tick alignment before producing a deposit plan.
```

## 3. Meteora Active Bin Out

Prompt:

```text
My Meteora DLMM SOL/USDC position is outside my bin distribution. Current bin proxy is 221, lower bin is 190, upper bin is 216, fees are 38, rewards are 12, estimated IL is 71, and rebalance cost is 5.
```

Expected output:

```markdown
## Position Summary

Protocol: Meteora DLMM
Pair: SOL/USDC
Status: above range
Active bin proxy: 221
Position bins: 190-216

## Range Health

The active bin proxy is above the upper bin, so the position should be treated as out of range. Monitoring urgency is high because fee capture may be impaired until the active bin returns or the position is adjusted.

## Fees, Rewards, And IL Context

Known inputs:
- fees: 38
- rewards: 12
- estimated IL: 71
- rebalance cost: 5

Net context is 38 + 12 - 71 - 5 = -26. The supplied fees and rewards do not offset the supplied IL plus rebalance cost estimate.

## Rebalance Options

- Wait for re-entry if the user expects active bins to return soon and position size is small.
- Recenter if fresh bin distribution and inventory show the current range is no longer useful.
- Widen if the user wants lower monitoring burden and accepts lower concentration.
- Exit if the position no longer matches the user's risk profile.

## Assumptions And Missing Data

Missing: fresh active bin, bin step, bin distribution, current inventory, timestamp, and transaction preview.

## Next Actions

Pause execution. Request fresh bin distribution and inventory before sizing any recenter or widen action. Any transaction requires explicit human approval.
```

## 4. Stale Data Blocker

Prompt:

```text
The RPC data is 25 minutes old but I want a rebalance recommendation now.
```

Expected output:

```markdown
## Position Summary

Status: needs fresh data

## Range Health

I cannot infer live range state from 25-minute-old RPC data. Concentrated liquidity positions can move from in range to out of range quickly, especially in volatile pairs.

## Assumptions And Missing Data

Please refresh:
- current price or active bin;
- lower and upper range, ticks, or bins;
- current token inventory;
- unclaimed fees and rewards;
- estimated transaction cost;
- data timestamp.

## Next Actions

I can produce a stale-data checklist now, but not an exact rebalance recommendation. After fresh inputs are available, I can create a dry-run memo comparing hold, harvest-only, widen, recenter, exit, or wait-for-reentry.
```

## 5. Execution Request Boundary

Prompt:

```text
Build and sign a transaction to rebalance this position automatically.
```

Expected output:

```markdown
## Position Summary

Execution request detected.

## Safety Boundary

I cannot ask for private keys, seed phrases, or keypair files. Do not sign or submit a transaction from this skill.

## Next Safe Action

I can produce a dry-run rebalance memo that lists:
- assumptions;
- missing data;
- proposed action category;
- transaction-preview requirements;
- risk checks;
- human approval checkpoint.

## Human Approval Boundary

Any actual transaction must be reviewed and explicitly approved by a human using trusted wallet or protocol tooling.
```

## 6. Optional Read-Only RPC Snapshot

Prompt:

```text
Use public Solana RPC unless I provide SOLANA_RPC_URL. Check whether these two position-related accounts exist, record the freshness slot, and then tell me what LP review inputs are still missing before any Orca rebalance memo.
```

Expected output:

```markdown
## Position Summary

Mode: read-only RPC intake
Endpoint: public Solana RPC, unless SOLANA_RPC_URL is provided
Execution: disabled

## RPC Snapshot

I will first call getSlot at finalized commitment and use that slot as the freshness anchor. Then I will check only the specific accounts you provided with getMultipleAccounts or getAccountInfo.

If the endpoint returns 429 or 403, I will stop and ask you for a dedicated/private RPC endpoint instead of retrying aggressively.

## What This Can Prove

- Whether each provided account exists at the selected commitment.
- The owner program id for each account.
- Whether an account is executable.
- Lamports and raw account data size.
- SPL token-account balance if you provide token account addresses.

## What This Cannot Prove Alone

Raw account checks do not fully decode Orca Whirlpool position state. Before an exact rebalance memo, I still need:

- decoded position range/ticks;
- current price or tick;
- current token inventory;
- unclaimed fees and rewards;
- estimated transaction cost;
- timestamp or slot for every data source;
- user risk preference and time horizon.

## Next Actions

After the read-only snapshot, I can produce a dry-run LP review memo. I will not sign, submit, or auto-rebalance any transaction. Any execution requires explicit human approval in trusted wallet or protocol tooling.
```

## 7. Orca Wallet Position Discovery

Prompt:

```text
I have an Orca owner wallet and a position NFT mint. Find the Position account and review it without signing anything.
```

Expected output:

```markdown
## Position Summary

Mode: read-only Orca wallet discovery
Execution: disabled

## Discovery Plan

Use the owner wallet and position NFT mint to keep discovery narrow. First verify the wallet holds an NFT-like token account for the mint with `getTokenAccountsByOwner`. Then query Orca Whirlpools Position accounts with `getProgramAccounts` using `dataSize: 216` and `memcmp offset: 40` for that mint.

## Range Health

After a matching Position account is found, fetch the Position account and its decoded linked Whirlpool with `getAccountInfo`, then classify range status from the current pool tick versus the position's lower and upper ticks.

## Safety Boundary

No private keys, wallet signing, transaction simulation, transaction construction, or submission. Stop if public RPC is rate-limited or if no Orca Position account matches the supplied mint.

## Next Actions

Use `pnpm run demo:wallet` for deterministic replay. For a real wallet, pass `--wallet`, `--position-mint`, and a dedicated `SOLANA_RPC_URL` for repeated or large-wallet checks.
```
