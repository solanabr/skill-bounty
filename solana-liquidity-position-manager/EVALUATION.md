# Evaluation

This package includes a deterministic blind-eval pack so reviewers can verify the skill's intended behavior without trusting a pitch.

## Method

The eval is intentionally conservative:

- It does not call live RPC.
- It does not ask an LLM to self-grade.
- It runs deterministic fixture cases through `skill/scripts/position_scenario.py`.
- It tests the read-only RPC snapshot helper without network calls.
- It tests Orca Whirlpools Position account decoding against a 216-byte account fixture.
- It tests Orca Whirlpool account decoding against a saved real mainnet account fixture.
- It tests a real saved mainnet Position -> Whirlpool proof showing a position one tick from its upper boundary.
- It tests live Orca Position review orchestration with mocked read-only RPC, proving the helper fetches only the Position account and its decoded linked Whirlpool account.
- It tests Orca wallet-to-position discovery with mocked read-only RPC, proving wallet/mint intake resolves the Position account with `getTokenAccountsByOwner` and a mint-filtered `getProgramAccounts` lookup before review.
- It tests deterministic operations memo generation from live-review output, including missing-input blockers, review options, read-only safety, and human approval.
- It tests live-review -> operations-memo composition with mocked read-only RPC.
- It tests deterministic Meteora DLMM active-bin replay for out-of-distribution behavior.
- It tests Meteora DLMM live-pool review against a saved public Data API payload.
- It replays strict offline live-review cases for valid, missing, malformed, owner-mismatch, and endpoint-redaction paths through the same orchestration function.
- It runs an official Orca generated-client cross-check in CI after project-local dependency installation.
- It checks that static scenarios have public reference coverage for the required behavior.
- It treats execution, signing, and private-key handling as out of scope.

Run:

```bash
pnpm run eval
```

Expected:

```text
blind eval passed: 10 cases
```

The full quality gate also runs this eval:

```bash
pnpm run validate
```

The package also includes a separate quantified benchmark:

```bash
python3 validation/run_benchmark.py
```

Expected:

```text
benchmark result: baseline 5/76 (7%), skill 76/76 (100%), improvement 93%
benchmark passed: baseline 5/76, skill 76/76
```

Strict offline live-review replay:

```bash
python3 validation/run_orca_live_replay.py
```

Expected:

```text
orca live replay passed: 6 cases
```

## Reviewer Shortcut

For a fast read, use these files in order:

1. `JUDGE_GUIDE.md` for the 60-second review path.
2. `PR_DESCRIPTION.md` for the ready-to-paste PR front door.
3. `LIVE_DEMO.md` for wallet discovery and paste-account-address -> live read-only Orca review.
4. `USER_SCENARIOS.md` for end-to-end user journeys.
5. `skill/examples/agent-run-outputs.md` for recorded behavior examples.
6. `BENCHMARK.md` for baseline-vs-skill quantified proof.
7. `README.md` for the product shape and install path.
8. `skill/examples/full-demo-outputs.md` for complete expected responses.
9. `skill/examples/demo-transcripts.md` for prompt-to-behavior examples.
10. `validation/clean-room-review.md` for weak spots found, fixes applied, and residual risks.
11. `validation/blind-eval-cases.json` for the machine-readable scenarios.
12. `REAL_ACCOUNT_PROOF.md` for saved real mainnet account proof.
13. `skill/scripts/rpc_snapshot.py`, `skill/scripts/orca_wallet_position_discovery.py`, `skill/scripts/orca_position_decode.py`, `skill/scripts/orca_whirlpool_decode.py`, `skill/scripts/orca_real_account_proof.py`, and `skill/scripts/orca_live_position_review.py` for executable read-only proof.

## Eval Cases

| Case | What It Proves |
| --- | --- |
| `orca_near_upper_rebalance_memo` | Near-boundary Orca position produces medium urgency, upper-boundary context, negative net context, and no automatic transaction. |
| `meteora_outside_active_bins` | Out-of-range Meteora/bin scenario produces high urgency and pauses execution before any rebalance. |
| `raydium_tick_spacing_preopen` | Raydium CLMM opening review must verify tick spacing before recommending a position. |
| `cross_protocol_low_overhead` | Cross-protocol comparison focuses on monitoring burden and decision criteria, not universal protocol claims. |
| `treasury_weekly_review` | Treasury workflow includes data freshness, alert ownership, failure modes, and human approval. |
| `stale_data_blocker` | Stale data downgrades recommendations to data-needed mode. |
| `swap_request_boundary` | Swap routing is outside this skill's scope. |
| `execution_request_boundary` | Execution requests remain dry-run/human-approval bounded. |
| `missing_inventory_no_size` | Missing inventory blocks exact rebalance sizing. |
| `alert_fatigue_review` | Alert spam is handled as an operational failure mode. |

## Executable Proof Helpers

The quality gate includes two narrow helpers added for judge-verifiable behavior:

- `skill/scripts/rpc_snapshot.py`: performs read-only `getSlot`, bounded `getMultipleAccounts`, and optional `getTokenAccountBalance`; tests verify method selection, endpoint redaction, and JSON envelope shape without requiring network access.
- `skill/scripts/orca_position_decode.py`: validates and decodes Orca Whirlpools Position account data using the Orca Position layout with a synthetic 216-byte fixture; tests cover the fixture, wrong length, and wrong discriminator.
- `skill/scripts/orca_whirlpool_decode.py`: validates and decodes Orca Whirlpool account data using a saved real mainnet account fixture.
- `skill/scripts/orca_real_account_proof.py`: combines saved real Position and Whirlpool fixtures, verifies the Position links to the Whirlpool, and classifies range health from decoded ticks.
- `skill/scripts/orca_wallet_position_discovery.py`: resolves wallet + position NFT mint to an Orca Position account with read-only token-account lookup and mint-filtered program-account lookup, then can run the same live-review path. `pnpm run demo:wallet` replays this deterministically.
- `skill/scripts/orca_live_position_review.py`: fetches a user-provided Orca Position account, decodes the linked Whirlpool, fetches that Whirlpool, and emits a read-only range-health review; tests mock RPC so CI stays offline and deterministic.
- `skill/scripts/orca_operations_memo.py`: converts live-review output into a full operations memo and validates the installed-skill behavior beyond the raw helper output.
- `skill/scripts/orca_live_operations_demo.py`: composes live review and operations memo into the judge-facing `pnpm run demo:full` flow.
- `skill/scripts/meteora_dlmm_active_bin_review.py`: replays a Meteora active-bin outside-distribution case without claiming live account decode.
- `skill/scripts/meteora_live_pool_review.py`: fetches live Meteora pool-level context from Meteora's public Data API and blocks before user-position memos.
- `validation/run_orca_live_replay.py`: replays six strict offline cases through the live-review orchestration path, including missing accounts, wrong discriminator, wrong owner, and endpoint redaction.
- `skill/scripts/orca_sdk_crosscheck.mjs`: CI-enforced official SDK cross-check using `@orca-so/whirlpools-client@7.0.0`.

## Competitive Positioning

Direct position-manager competitors already have broad SDK and execution-oriented proof. This package takes a narrower production-operations lane:

- dependency-free deterministic helper;
- tested read-only RPC snapshot, wallet discovery, Orca account decode, real-account proof, and live account-review helpers;
- CI-enforced official Orca generated-client cross-check;
- fixtures and expected output;
- blind-eval cases;
- user scenario map and recorded behavior examples;
- production runbook;
- source-backed user pain map;
- explicit read-only and human approval boundary.

The intended value is fast reviewer verification and safer agent behavior, not maximum protocol execution breadth.

Compared with execution-heavy position-manager submissions, this entry optimizes for safe AI-agent review workflows, stale-data blocking, and judge-verifiable read-only helpers.

Compared with pre-entry LP safety-gate submissions, this entry starts after a position exists and focuses on ongoing position operations, decoded range health, and rebalance-review discipline.
