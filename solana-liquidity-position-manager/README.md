# Solana Liquidity Position Manager Skill

A Solana AI Kit skill for operating concentrated liquidity positions across Orca Whirlpools, Raydium CLMM, and Meteora DLMM.

This submission targets the bounty seed idea for a CLMM position manager, but frames it as an operational lifecycle skill: inventory positions, assess range health, reason about fees versus impermanent loss, draft rebalance memos, and design alerts without pretending to provide financial advice.

## Why This Matters

Concentrated liquidity is powerful but operationally fragile. LPs choose active ranges, positions can stop earning fees when price leaves range, protocol mechanics differ, and rebalance decisions mix math, market assumptions, fees, risk, and transaction cost.

This skill helps agents produce structured, source-backed analysis instead of one-off guesses.

## What It Does

- Routes between Orca Whirlpools, Raydium CLMM, Meteora DLMM, and cross-protocol LP workflows.
- Produces position-health reviews with explicit assumptions.
- Drafts fee-versus-IL and rebalance decision memos.
- Designs alert thresholds for range, fee, IL, reward, and volatility monitoring.
- Includes practical examples, fixtures, expected outputs, and a deterministic scenario helper.
- Keeps financial-risk boundaries explicit: no profit guarantees, no automated execution, no financial advice.

## Proof Pack

- Judge guide: `JUDGE_GUIDE.md`.
- Submission brief: `SUBMISSION.md`.
- PR description draft: `PR_DESCRIPTION.md`.
- Live paste-account demo: `LIVE_DEMO.md`.
- Real mainnet account proof: `REAL_ACCOUNT_PROOF.md`.
- Quantified benchmark: `BENCHMARK.md`.
- User scenario map: `USER_SCENARIOS.md`.
- Deterministic scenario helper: `skill/scripts/position_scenario.py`.
- Read-only RPC snapshot helper: `skill/scripts/rpc_snapshot.py`.
- Orca Position account decoder: `skill/scripts/orca_position_decode.py`.
- Orca Whirlpool account decoder: `skill/scripts/orca_whirlpool_decode.py`.
- Real Orca account proof runner: `skill/scripts/orca_real_account_proof.py`.
- Live Orca Position review by account address: `skill/scripts/orca_live_position_review.py`.
- Orca wallet-to-position discovery: `skill/scripts/orca_wallet_position_discovery.py`.
- Deterministic operations memo replay: `skill/scripts/orca_operations_memo.py`.
- Live Orca review -> operations memo demo: `skill/scripts/orca_live_operations_demo.py`.
- Meteora DLMM active-bin replay: `skill/scripts/meteora_dlmm_active_bin_review.py`.
- Live Meteora DLMM pool review: `skill/scripts/meteora_live_pool_review.py`.
- CI-enforced official SDK cross-check: `skill/scripts/orca_sdk_crosscheck.mjs`.
- Optional read-only RPC intake: `skill/references/read-only-rpc-intake.md`.
- Agent scenario routing: `skill/references/user-scenario-map.md`.
- Operator pain map: `skill/references/operator-pain-map.md`.
- Production runbook: `skill/references/production-runbook.md`.
- Input schema: `skill/references/input-schema.md`.
- Reusable fixtures: `skill/examples/fixtures/`.
- Orca Position account fixture: `skill/examples/fixtures/orca-position-account.json`.
- Real Orca mainnet fixtures: `skill/examples/fixtures/orca-mainnet-position-account.json` and `skill/examples/fixtures/orca-mainnet-whirlpool-account.json`.
- Orca wallet discovery replay fixture: `skill/examples/fixtures/orca-wallet-position-discovery.json`.
- Expected output: `skill/examples/expected-output-orca.md`.
- Demo transcripts: `skill/examples/demo-transcripts.md`.
- Recorded agent outputs: `skill/examples/agent-run-outputs.md`.
- Full demo outputs: `skill/examples/full-demo-outputs.md`.
- Blind evaluation pack: `EVALUATION.md` and `validation/blind-eval-cases.json`.
- Clean-room review: `validation/clean-room-review.md`.
- Unit tests: `validation/test_position_scenario.py`.
- Local quality gate: `validation/quality-gate.sh`.
- GitHub Actions workflow: `.github/workflows/quality-gate.yml`.

This does not yet ship live SDK-based rebalance execution; it is intentionally read-only and operations-focused.

## Fit With Solana AI Kit

The package follows the Solana AI Kit reference shape:

- `skill/SKILL.md` is a concise routing hub.
- `skill/references/` holds progressive protocol and workflow context.
- `skill/examples/` contains realistic demo prompts, recorded behavior examples, and expected outputs.
- `skill/scripts/` contains optional deterministic helpers.
- `skill/agents/openai.yaml` adds UI-facing skill metadata.
- `validation/quality-gate.sh` checks merge-readiness.

## Install

Clone the repo and install the skill into a Claude/Codex skills directory:

```bash
git clone https://github.com/xzx-xzxx/solana-ai-kit-bounty.git
cd solana-ai-kit-bounty
./install.sh --dest ~/.claude/skills
```

Install project-local proof dependencies before running the judge gate:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache \
  pnpm install --frozen-lockfile --store-dir .pnpm-store
```

Project-local test install:

```bash
./install.sh --dest .tmp/skills
```

The installer copies `skill/` to `<dest>/solana-liquidity-position-manager`.

## Example Prompts

```text
I have a SOL/USDC Orca Whirlpool position with range 125-180, current price 171, fees $42, and estimated IL $65. Should I rebalance?
```

```text
Compare Orca Whirlpools, Raydium CLMM, and Meteora DLMM for a stable pair LP strategy. I care about operational monitoring and rebalancing overhead.
```

```text
Design alert thresholds for a Meteora DLMM SOL/USDC position using a medium-risk LP strategy.
```

## Scenario Helper

JSON output:

```bash
python3 skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json
```

Markdown memo input:

```bash
python3 skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/orca-sol-usdc-near-upper.json \
  --format markdown
```

The helper uses user-provided data only. It does not fetch live protocol state, build transactions, or provide financial advice.

Read-only RPC snapshot:

```bash
python3 skill/scripts/rpc_snapshot.py \
  --account <POSITION_OR_POOL_ACCOUNT> \
  --token-account <TOKEN_ACCOUNT>
```

Orca Position account fixture decode:

```bash
python3 skill/scripts/orca_position_decode.py \
  --input-json skill/examples/fixtures/orca-position-account.json \
  --format summary
```

Real Orca account proof:

```bash
python3 skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown
```

Live read-only Orca Position review:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea \
  --format markdown
```

Live read-only Orca review followed by an operations memo:

```bash
pnpm run demo:full
```

Deterministic Orca wallet discovery followed by the same review path:

```bash
pnpm run demo:wallet
```

Live Orca wallet discovery through public RPC:

```bash
pnpm run demo:wallet:live
```

Meteora DLMM active-bin replay:

```bash
pnpm run demo:meteora
```

Live Meteora DLMM pool review:

```bash
pnpm run demo:meteora-live
```

Official SDK cross-check:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache pnpm install --store-dir .pnpm-store
pnpm run orca:sdk-crosscheck
```

## Optional Read-Only RPC Intake

When a user asks for current on-chain context, the skill can guide Codex to make lightweight read-only Solana JSON-RPC checks through public RPC or the user's own `SOLANA_RPC_URL`. The package includes `skill/scripts/rpc_snapshot.py` for a tested, narrow snapshot path.

Supported checks are intentionally narrow:

- `getSlot` for freshness;
- `getAccountInfo` for account existence, owner, executable flag, lamports, and context slot;
- `getMultipleAccounts` for a small known set of accounts;
- `getTokenAccountBalance` for known SPL token accounts.
- `getTokenAccountsByOwner` and mint-filtered `getProgramAccounts` for bounded Orca wallet-to-position discovery.

Public RPC is suitable only for lightweight checks. For repeated reviews, large wallets, production workflows, or API-key access, the user should provide a dedicated endpoint. The skill does not sign transactions, submit transactions, perform auto-rebalancing, or claim full CLMM/DLMM decoding from raw account data alone. It does include a narrow `skill/scripts/orca_position_decode.py` utility that validates and decodes Orca Whirlpools Position account fields from base64 account data or a JSON fixture.

For Orca Position accounts, the lowest-friction flow is `skill/scripts/orca_wallet_position_discovery.py`: the user provides a wallet and, when available, a position NFT mint from their wallet/protocol UI. The helper uses `getTokenAccountsByOwner`, resolves the Orca Position account with a `position_mint` memcmp filter, and can then run the same Position -> linked Whirlpool review path. It redacts API-key endpoints and never signs or submits transactions.

If the user already knows the Position account, use `skill/scripts/orca_live_position_review.py`: it fetches that account, decodes the linked Whirlpool account, fetches the Whirlpool, and emits a read-only range-health memo input with only two `getAccountInfo` calls.

## User Scenarios

`USER_SCENARIOS.md` maps the main user journeys:

- first-run onboarding;
- public/private RPC snapshot;
- Orca wallet discovery and near-boundary memo;
- Raydium pre-open tick alignment;
- Meteora out-of-bin recovery;
- treasury weekly review;
- stale-data blocker;
- execution request boundary.

Each scenario points to a recorded behavior example in `skill/examples/agent-run-outputs.md` so reviewers can see what a user should actually receive after installing the skill.

## Validation

```bash
pnpm run validate
```

Expected result:

```text
quality gate passed
```

The gate includes unit tests, RPC snapshot helper checks, Orca Position decoder checks, Orca Whirlpool decoder checks, wallet-to-position discovery checks, real-account proof checks, strict offline replay for the live Orca review path, Meteora active-bin replay checks, Meteora live-pool fixture checks, internal link checks, install smoke test, demo artifact checks, user-scenario checks, Node resolution checks, and the blind-eval pack described in `EVALUATION.md`. GitHub Actions installs project-local Node dependencies and runs the official Orca SDK cross-check as a required CI step.

Judge-facing scripts:

```bash
pnpm run validate
pnpm run test
pnpm run eval
pnpm run smoke
pnpm run demo
pnpm run demo:memo
pnpm run demo:full
pnpm run demo:wallet
pnpm run demo:wallet:live
pnpm run demo:meteora
pnpm run demo:meteora-live
pnpm run pre-submit
```

`validate`, `test`, `eval`, `smoke`, `demo:memo`, `demo:wallet`, and `demo:meteora` are deterministic/offline after project-local dependencies are installed. `demo`, `demo:full`, `demo:wallet:live`, and `demo:meteora-live` intentionally perform live read-only checks against public endpoints.

## Bounty Positioning

This is a single flagship submission optimized for the Solana AI Kit skill bounty.

- Usefulness: recurring DeFi operations problem with real capital at risk.
- Novelty: operations lifecycle workflow with protocol-specific routing, not only position math.
- Quality: source-backed references, examples, fixtures, tests, CI workflow, validation, deterministic helper.
- Fit: progressive loading and installable skill layout.

The positioning is intentionally conservative: this is a production-oriented LP operations skill, not a trading bot. It emphasizes data freshness, optional read-only RPC intake, alert ownership, runbooks, deterministic memos, and human approval before execution.

Compared with broader execution-manager submissions, this package wins on judge-verifiable real Orca provenance, wallet-to-position onboarding, official SDK cross-check proof, and a read-only agent-safety boundary that is easy to install, inspect, and merge.

## Sources

- Orca docs: https://docs.orca.so/
- Orca Whirlpools repo: https://github.com/orca-so/whirlpools
- Raydium CLMM docs: https://docs.raydium.io/products/clmm
- Raydium CLMM math: https://docs.raydium.io/algorithms/clmm-math
- Meteora docs: https://docs.meteora.ag/get-started
- Solana AI Kit: https://github.com/solanabr/solana-ai-kit
- Reference skill: https://github.com/solanabr/solana-game-skill
- Solana public RPC endpoints: https://solana.com/docs/references/clusters
- Solana JSON-RPC `getAccountInfo`: https://solana.com/docs/rpc/http/getaccountinfo
- Solana JSON-RPC `getTokenAccountsByOwner`: https://solana.com/docs/rpc/http/gettokenaccountsbyowner
- Solana JSON-RPC `getProgramAccounts`: https://solana.com/docs/rpc/http/getprogramaccounts

## License

MIT
