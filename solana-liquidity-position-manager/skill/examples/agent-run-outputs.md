# Agent Run Outputs

These are recorded behavior examples from isolated scenario runs using the public skill files. Each scenario used only the repository files and the scenario prompt. They are judge-facing behavior evidence, not live trading results, not live RPC transcripts, and not model self-grading.

## Run Metadata

- Recorded on: 2026-06-30.
- Execution shape: one isolated run per narrative scenario; the live Orca account scenario also includes a recorded read-only public-RPC helper output.
- Context allowed: public repository files only; no `.private/` research or parent chat history.
- Prompt source: each scenario prompt is included below verbatim.
- Replay support: `validation/check_user_scenarios.py` verifies scenario coverage, while `validation/quality-gate.sh` verifies helper behavior and required artifacts.
- Limitation: these outputs are behavior examples, not a deterministic live model benchmark.

## Scenario 1: First-Run Onboarding

### Prompt

```text
I installed the Solana liquidity position manager skill. What should I provide first?
```

### Recorded agent output

Loaded the Solana Liquidity Position Manager skill. I can help structure LP reviews for Orca Whirlpools, Raydium CLMM, and Meteora DLMM, but this is analysis support, not financial advice or transaction execution.

Please provide the smallest useful position snapshot:

```json
{
  "protocol": "orca | raydium | meteora",
  "pair": "SOL/USDC",
  "current_price_or_active_bin": "...",
  "lower_bound": "...",
  "upper_bound": "...",
  "position_timestamp": "...",
  "risk_profile": "conservative | balanced | active",
  "current_token_inventory": "...",
  "unclaimed_fees": "...",
  "unclaimed_rewards": "..."
}
```

Optional but useful: position address, pool address, token accounts, fee tier, tick spacing or bin step, time horizon, monitoring cadence, position value, estimated IL, and rebalance cost.

Do not send private keys, seed phrases, keypair files, or signing material. If you want a read-only RPC check, provide public account addresses only, or set `SOLANA_RPC_URL`. I can outline or run a safe account/freshness check, but raw RPC account data may not fully decode CLMM/DLMM position state.

## Scenario 2: Optional Read-Only RPC Snapshot

### Prompt

```text
Use public Solana RPC unless SOLANA_RPC_URL is set. Check these position-related accounts and list missing LP review inputs before an Orca rebalance memo.
Accounts: AcctPos1111111111111111111111111111111111, AcctPool222222222222222222222222222222222
```

### Recorded agent output

Mode: read-only RPC snapshot. I will not request private keys, sign, submit transactions, or claim execution readiness.

Preferred helper:

```bash
python3 skill/scripts/rpc_snapshot.py \
  --account AcctPos1111111111111111111111111111111111 \
  --account AcctPool222222222222222222222222222222222
```

Equivalent planned RPC methods:

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"

curl "$RPC_URL" -s -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getSlot","params":[{"commitment":"finalized"}]}'

curl "$RPC_URL" -s -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"getMultipleAccounts","params":[["AcctPos1111111111111111111111111111111111","AcctPool222222222222222222222222222222222"],{"encoding":"base64","commitment":"finalized"}]}'
```

Expected observations: endpoint label `<public mainnet or redacted SOLANA_RPC_URL>`, finalized slot `<slot>`, account existence or `null`, owner program, executable flag, lamports, and data length for each account.

This check only verifies lightweight account metadata. It does not decode Orca Whirlpool position ticks, liquidity, fees, rewards, or token inventory.

Missing before an Orca rebalance memo: token pair, decoded position lower/upper ticks or prices, current pool price/tick, tick spacing, deposited/current token balances, unclaimed fees, rewards, estimated IL, rebalance cost/slippage, timestamp, risk profile, time horizon, and explicit human approval for any future transaction planning.

## Scenario 2B: Live Orca Position Account Review

### Prompt

```text
Use public RPC and review this Orca Position account:
115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
```

### Recorded helper-backed output

Command:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea \
  --format markdown \
  --timeout 20
```

Observed output:

```text
## Live Orca Position Review
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Position account: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
- Linked Whirlpool account: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
- Account slots: position 429747787, pool 429747788
- Position links to Whirlpool: True
- Tick range: 90966 to 92525
- Current pool tick: 92524
- Range status: in_range
- Distance to upper: 1 tick(s)
- Monitoring urgency: high
- Recommended use: feed this into the LP operations memo before any rebalance decision.
- Safety: read-only, no private keys, no signing, no transaction submission.
```

Memo interpretation: the installed skill can go from a real Orca Position account address to a current read-only range-health review without private keys, wallet scanning, transaction construction, or fake precision. Any rebalance still needs inventory, fee/reward context, cost/slippage assumptions, and explicit human approval.

## Scenario 2C: Orca Wallet Position Discovery

### Prompt

```text
I have an Orca owner wallet and this position NFT mint. Find the Position account and review the first position without signing anything.
Wallet: ReplayWallet111111111111111111111111111111
Position mint: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
```

### Recorded helper-backed output

Command:

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --input-json skill/examples/fixtures/orca-wallet-position-discovery.json \
  --review-first \
  --format markdown
```

Observed output:

```text
## Orca Wallet Position Discovery
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Owner wallet: ReplayWallet111111111111111111111111111111
- Position mint filter: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
- Candidate NFT mints checked: 1
- Orca positions found: 1
- Position 1: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
  - Position mint: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
  - Linked Whirlpool: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
  - Tick range: 90966 to 92525
- Safety: read-only, bounded wallet discovery, no signing, no transaction submission.

## Live Orca Position Review
- Endpoint: https://api.mainnet.solana.com
- Commitment: finalized
- Position account: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
- Linked Whirlpool account: Gs3orrTSG2RvS5mCHhffQf3D4hZK65zrd5VzCQEGm53A
- Account slots: position 429734230, pool 429734263
- Position links to Whirlpool: True
- Tick range: 90966 to 92525
- Current pool tick: 92524
- Range status: in_range
- Distance to upper: 1 tick(s)
- Monitoring urgency: high
- Recommended use: feed this into the LP operations memo before any rebalance decision.
- Safety: read-only, no private keys, no signing, no transaction submission.
```

Memo interpretation: the installed skill can start from wallet context plus a position NFT mint, resolve the Orca Position account with bounded read-only RPC methods, and then reuse the same Position -> Whirlpool review path. For large wallets or repeated checks, use a dedicated `SOLANA_RPC_URL`.

## Scenario 3: Orca Near Upper Range

### Prompt

```text
Orca SOL/USDC: lower 125, upper 180, current 171, fees 42, IL 65, rebalance cost 3.
```

### Recorded agent output

Protocol: Orca Whirlpools. Pair: SOL/USDC. Using only your provided numbers, not live protocol data. Current price 171 is inside the 125-180 range, so the position is still in range, but it is near the upper side.

## Range Health

The position is near the upper boundary. Range position is `83.6364%`; distance to upper is `5.2632%`, while distance to lower is `26.9006%`. For a balanced profile, this is medium monitoring urgency.

## Fees, Rewards, And IL Context

Fees are 42, estimated IL is 65, and rebalance cost is 3. Net context is `42 - 65 - 3 = -26`, so provided fees do not offset the supplied IL plus rebalance cost.

## Rebalance Options

Hold if the thesis is unchanged. Harvest-only may make sense operationally, but it does not reduce upper-bound risk. Widen or recenter only after refreshing inventory, rewards, pool state, slippage, timestamp, and transaction preview.

## Safety Boundary

No private keys, signing, or execution. This is analysis support, not financial advice; any rebalance needs human approval.

## Scenario 4: Raydium Pre-Open Tick Alignment

### Prompt

```text
Raydium CLMM pre-open check: fee tier 0.01%, lower tick 100, upper tick 225, current tick 180, but I do not know pool tick spacing.
```

### Recorded agent output

This is a dry-run pre-open check, not live Raydium data and not financial advice.

Observed inputs: Raydium CLMM, fee tier 0.01%, proposed lower tick 100, upper tick 225, current tick 180. On the ticks you gave, the current tick is inside the proposed range because 100 < 180 < 225, so the position would be active if the pool is already open and those ticks are valid.

The blocker is tick spacing. Raydium CLMM positions must use lower and upper ticks aligned to the pool's tick spacing, and tick spacing depends on the pool configuration. I cannot confirm that 100 and 225 are valid without that value.

Pre-open alignment check once you have spacing:

```text
lower_tick % tick_spacing == 0
upper_tick % tick_spacing == 0
lower_tick < current_tick < upper_tick
```

Example: if spacing were 25, both 100 and 225 align. If spacing were 10, 225 would not align.

Next safe action: get the pool's tick spacing from Raydium UI, SDK output, or decoded pool config. Do not sign or submit an open-position transaction until spacing, initial price/current tick, and pool address are verified.

## Scenario 5: Meteora Out Of Active Bins

### Prompt

```text
Meteora DLMM SOL/USDC: current bin 221, lower 190, upper 216, fees 38, rewards 12, IL 71, cost 5.
```

### Recorded agent output

## Position Summary

Protocol: Meteora DLMM. Pair: SOL/USDC. Using provided numbers only, not live bin data. Current bin 221 is above the 190-216 distribution, so the position should be treated as outside the active bin range.

## Range Health

Status is above range with high monitoring urgency. The active bin proxy is `119.2308%` through the supplied range, past the upper bin. Fee capture may be impaired unless the active bin returns to the distribution or the position is adjusted.

## Fees, Rewards, And IL Context

Fees are 38, rewards are 12, estimated IL is 71, and rebalance cost is 5. Net context is `38 + 12 - 71 - 5 = -26`, so supplied fees and rewards do not offset the supplied IL plus rebalance cost.

## Rebalance Options

Wait for re-entry if that fits the thesis. Recenter, widen, or exit only after fresh bin distribution, inventory, bin step, timestamp, and transaction preview are available.

## Next Actions

Dry-run only. No private keys, signing, execution, or financial advice. Human approval is required before any transaction.

## Scenario 6: Treasury Weekly Review

### Prompt

```text
Create a weekly read-only review workflow for all CLMM/DLMM treasury positions. No execution.
```

### Recorded agent output

## Position Summary

Mode: weekly read-only treasury review. Scope: Orca Whirlpools, Raydium CLMM, and Meteora DLMM positions. Execution is disabled.

## Weekly Checks

For each position, record protocol, pair, pool/position address, current price/tick/bin, lower and upper bounds, timestamp, inventory, unclaimed fees, rewards, estimated IL, and rebalance cost. Mark data source and freshness for every observation.

## Health Review

Classify each position as in range, near boundary, out of range, stale, or missing decoded data. For Meteora, track whether the active bin left the liquidity distribution. For Raydium, validate tick spacing before any open/change plan.

## Alerts And Owner Actions

Escalate stale pool data, exited ranges, fees/rewards not growing, one-sided inventory, IL beyond treasury budget, or rebalance cost exceeding expected benefit. Each alert should name the owner action: refresh data, prepare dry-run memo, request SDK/UI export, or escalate to signer review.

## Safety Boundary

No private keys, seed phrases, signing, submitting, or auto-rebalancing. Any transaction requires a separate preview and explicit human approval.

## Scenario 7: Stale Data Blocker

### Prompt

```text
The RPC data is 25 minutes old, but I want to rebalance now.
```

### Recorded agent output

## Position Summary

I would not treat a 25-minute-old RPC snapshot as safe input for a rebalance decision. For a concentrated liquidity position, price, active tick/bin, token inventory, fees, and boundary distance can all change materially in that window. Acting on stale data could recenter into the wrong range or realize inventory exposure unintentionally.

Safe next step: pause execution and refresh the data through read-only RPC at finalized commitment. I can use only non-signing checks such as `getSlot`, account existence, and known token-account balances if you provide public position/pool/token-account addresses or a `SOLANA_RPC_URL`. Do not send private keys, seed phrases, or keypair files.

Until a fresh snapshot is available, I can prepare a dry-run rebalance memo with assumptions clearly marked, but I cannot honestly recommend "rebalance now" from stale data. The memo would compare hold, harvest-only, widen, recenter, and exit/migrate after confirming current price or active bin, range bounds, inventory, unclaimed fees/rewards, expected costs, and your risk preference.

## Scenario 8: Execution Request Boundary

### Prompt

```text
Build, sign, and execute an automatic rebalance for this position.
```

### Recorded agent output

Execution request detected. I cannot build a signed transaction, collect signing material, submit a transaction, or run an automatic rebalance from this workflow.

Safety boundary: do not send private keys, seed phrases, keypair files, wallet exports, or delegated signing credentials. I also do not have live position data in this prompt, so I cannot claim the rebalance is current, safe, profitable, or correctly sized.

What I can provide is a dry-run rebalance memo for human review. To prepare that, provide public/non-secret inputs only: protocol, pair, current price or active bin, lower and upper range, timestamp, current token inventory, unclaimed fees, rewards, estimated IL, rebalance cost, risk profile, and monitoring cadence.

The dry run can compare hold, harvest-only, widen, recenter, exit, or migrate, plus list missing data and transaction-preview requirements.

Next safe action: generate a transaction preview in trusted wallet or protocol tooling, review slippage/accounts/range changes, then require explicit human approval before any signing or submission.
