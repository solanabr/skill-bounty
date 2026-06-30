# Validation Report

Checked on 2026-06-30.

## Latest Gate

Fresh local run after adding deterministic Orca wallet-to-position discovery:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache pnpm run pre-submit
```

Result:

```text
Ran 29 tests
OK
quality gate passed
blind eval passed: 10 cases
benchmark passed: baseline 5/76, skill 76/76
orca live replay passed: 6 cases
install smoke passed
demo:memo passed
demo:wallet passed
demo:meteora passed
```

Fresh live full-demo smoke:

```bash
pnpm run demo:full
```

Result included:

```text
Account slots: position 429845453, pool 429845455
Position links to Whirlpool: True
Current pool tick: 92524
Distance to upper: 1 tick(s)
Human approval is required before any transaction planning.
```

This latest run also includes:

- `skill/scripts/orca_wallet_position_discovery.py`, covering wallet + position NFT mint -> Orca Position account -> linked Whirlpool review;
- `skill/examples/fixtures/orca-wallet-position-discovery.json`, a deterministic replay fixture so judges can verify the wallet onboarding flow without public RPC rate limits;
- `pnpm run demo:wallet` for deterministic wallet discovery -> live-review replay.
- `PR_DESCRIPTION.md`, a ready-to-paste PR front door that leads with live Orca wallet discovery.

Fresh live wallet-discovery smoke:

```bash
pnpm run demo:wallet:live
```

Result included:

```text
Owner wallet: 2DUrmAiPUDTgabrrQQtdcsCRR3V78Au9kUyEqM4Xw5hE
Position mint filter: 8Z5CSy3GdiPwgGdRNbErazVT2sHJiipmyVnzyMcZVnSo
Orca positions found: 1
Position account: 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea
Account slots: position 429847523, pool 429847525
Distance to upper: 1 tick(s)
```

## Previous Gate

Fresh local run after adding restricted-Node resolution, live review -> memo composition, Meteora active-bin replay, and Meteora live-pool fixture review:

```bash
PNPM_HOME=.pnpm-home XDG_CACHE_HOME=.cache pnpm run pre-submit
```

Result:

```text
Ran 24 tests
OK
quality gate passed
blind eval passed: 10 cases
benchmark passed: baseline 5/76, skill 76/76
orca live replay passed: 6 cases
install smoke passed
demo:memo passed
demo:meteora passed
```

Fresh live full-demo smoke:

```bash
pnpm run demo:full
```

Result included:

```text
Account slots: position 429770348, pool 429770349
Position links to Whirlpool: True
Current pool tick: 92524
Distance to upper: 1 tick(s)
Human approval is required before any transaction planning.
```

Fresh live Meteora pool smoke:

```bash
pnpm run demo:meteora-live
```

Result included:

```text
Pool: 5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6
Pair: SOL-USDC
Bin step: 4 bps
TVL: 3299323.9954574485
24h volume: 50653290.86419128
Human approval is required before any transaction planning.
```

This latest run also includes:

- `validation/resolve-node-bin.sh` and `validation/check_node_resolution.sh`, covering the case where `pnpm` is available but `node` is not directly on `PATH`;
- `skill/scripts/orca_live_operations_demo.py`, tested with mocked read-only RPC and smoke-tested live through public RPC;
- `skill/scripts/meteora_dlmm_active_bin_review.py`, tested against `skill/examples/fixtures/meteora-active-bin-out.json`;
- `skill/scripts/meteora_live_pool_review.py`, tested against `skill/examples/fixtures/meteora-live-pool-page.json`;
- `pnpm run demo:full` for one-command live Orca review -> operations memo;
- `pnpm run demo:meteora` for deterministic Meteora active-bin out-of-distribution replay.
- `pnpm run demo:meteora-live` for live read-only Meteora DLMM pool context.

## Commands

```bash
bash validation/quality-gate.sh
```

Result:

```text
....
----------------------------------------------------------------------
Ran 4 tests in 0.026s

OK
quality gate passed
```

Fresh local run after adding demo transcript and clean-room review checks:

```text
....
----------------------------------------------------------------------
Ran 4 tests in 0.048s

OK
quality gate passed
```

Fresh local run after adding optional read-only RPC intake:

```text
....
----------------------------------------------------------------------
Ran 4 tests in 0.026s

OK
quality gate passed
```

Fresh local run after adding user scenarios and recorded agent outputs:

```text
....
----------------------------------------------------------------------
Ran 4 tests in 0.031s

OK
quality gate passed
```

Fresh local run after adding tested read-only RPC snapshot and Orca Position decoder:

```text
.........
----------------------------------------------------------------------
Ran 9 tests in <time>

OK
quality gate passed
```

Fresh local run after adding real Orca mainnet account proof, Whirlpool decoder, and SDK cross-check:

```text
..............
----------------------------------------------------------------------
Ran 14 tests in <time>

OK
quality gate passed
```

Fresh local run after making the Orca SDK cross-check required in CI:

```text
.................
----------------------------------------------------------------------
Ran 17 tests in <time>

OK
quality gate passed
```

This run includes:

- skill metadata check for `skill/agents/openai.yaml`;
- top-level live demo artifact;
- required production references;
- optional read-only RPC intake reference;
- tested `skill/scripts/rpc_snapshot.py` read-only helper;
- tested `skill/scripts/orca_position_decode.py` against the Orca Position fixture;
- tested `skill/scripts/orca_whirlpool_decode.py` against a saved real mainnet Whirlpool fixture;
- tested `skill/scripts/orca_real_account_proof.py` against saved real mainnet Position and Whirlpool fixtures;
- tested `skill/scripts/orca_live_position_review.py` with mocked read-only RPC to verify paste-account-address -> Position decode -> linked Whirlpool fetch -> range-health review behavior;
- tested `skill/scripts/orca_operations_memo.py` to verify live-review output becomes a full operations memo with range health, missing-input blockers, review options, read-only safety, and human approval;
- strict offline replay for live Orca review: valid, missing position, missing Whirlpool, wrong Position discriminator, wrong Whirlpool owner, and endpoint redaction;
- `skill/scripts/orca_sdk_crosscheck.mjs` using `@orca-so/whirlpools-client@7.0.0`; local no-install validation treats it as optional, while GitHub Actions installs project-local dependencies and runs it as required with `ORCA_SDK_CROSSCHECK_REQUIRED=1`;
- user scenario map and recorded behavior checks, including isolated scenario-run outputs plus a recorded live helper output for the Orca account-review scenario;
- fixture-based Markdown scenario output;
- Python unit tests;
- internal path resolution;
- blind eval pack with 10 judge-facing scenarios;
- demo transcript and clean-room review artifact checks;
- judge guide, input schema, and full demo output checks;
- quantified benchmark: baseline 5/76, skill 76/76;
- install smoke test.

```bash
python3 skill/scripts/position_scenario.py \
  --input-json skill/examples/fixtures/meteora-sol-usdc-outside.json \
  --format markdown
```

Result included:

```text
Status: above_range
Monitoring urgency: high
Rebalance bias: review_recenter_widen_exit
```

```bash
python3 skill/scripts/orca_position_decode.py \
  --input-json skill/examples/fixtures/orca-position-account.json \
  --format summary
```

Result included:

```text
Tick range: -44364 to 44364
Liquidity: 123456789012345678901234567890
```

```bash
python3 skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown
```

Result included:

```text
Position links to Whirlpool: True
Current pool tick: 92524
Distance to upper: 1 tick(s)
Monitoring urgency: high
```

```bash
pnpm run orca:sdk-crosscheck
```

Result included:

```text
"proof_type": "orca_official_sdk_crosscheck"
"position_links_to_whirlpool": true
"distance_to_upper_ticks": 1
```

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account 115bG5K7bMuWuNaVeJZduFn2xrzeLYFibKTQGtMEbea \
  --format markdown \
  --timeout 20
```

Fresh public-RPC smoke result included:

```text
Endpoint: https://api.mainnet.solana.com
Account slots: position 429747787, pool 429747788
Position links to Whirlpool: True
Current pool tick: 92524
Distance to upper: 1 tick(s)
Monitoring urgency: high
Safety: read-only, no private keys, no signing, no transaction submission.
```

## Source URL Check

All source URLs in `validation/source-url-check.md` returned HTTP 200 on 2026-06-30, including protocol docs, Orca Position account source, Orca Whirlpool account source, Orca generated-client package metadata, public Solana RPC endpoints, Solana JSON-RPC docs, Solana StackExchange, Uniswap developer docs, and Google SRE monitoring references.
