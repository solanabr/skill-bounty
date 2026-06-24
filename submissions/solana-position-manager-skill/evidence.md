# Evidence: Solana Position Manager Skill

## Implementation

- Implementation PR: https://github.com/solanabr/position-manager-skill/pull/7
- Public branch: https://github.com/danielAsaboro/position-manager-skill/tree/feat/solana-position-manager-skill
- Final implementation commit at submission time: `3e087ca889d71d1dee340be65015099eef223297`

## Local verification

The following commands were run from the implementation repository:

```bash
npm run validate
npm run sdk:self-test
bash -n install.sh
npm test
npm run test:fetcher
```

Results:

- `npm run validate`: `PASS: solana-position-manager skill package is valid`
- `npm run sdk:self-test`: Raydium SDK v2, Meteora DLMM, Meteora CP-AMM, and Solana web3 loaded with expected read-only exports
- `bash -n install.sh`: shell syntax valid
- `npm test`: Node-only tooling, eval workflow, protocol registry, SDK adapter, and structured error handling checks passed
- `npm run test:fetcher`: fake JSON-RPC Orca position discovery tests passed

## External model evals

The final external summary is committed in the implementation PR as:

```text
evals/external-summary.json
```

Output-quality evals:

| Configuration | Assertions | Pass rate | Mean time | Mean tokens |
| --- | ---: | ---: | ---: | ---: |
| With skill | 30/30 | 100% | 103.24s | 189733.5 |
| Without skill baseline | 28/30 | 93.33% | 82.41s | 96373 |

The six output-quality prompts covered:

1. Orca Whirlpool health report and rebalance planning without signing
2. Five-protocol monitoring bot design
3. Meteora DLMM tight-range strategy audit
4. Surfpool/local RPC Orca read-only discovery
5. Five-surface adapter coverage and normalized fields
6. Structured failure reporting when RPC access fails

The two baseline-only failures were source-grounding gaps:

- Baseline did not use or instruct running `skill/scripts/orca_position_fetcher.mjs` for the Surfpool Orca discovery case.
- Baseline did not name `skill/scripts/pool_protocol_registry.mjs` or `skill/scripts/sdk_position_adapters.mjs` as the source of adapter coverage.

## Trigger evals

Trigger evals are committed as:

```text
evals/trigger-queries.json
```

Final trigger result:

- Total cases: 20
- Passed: 20
- Failed: 0
- Positive trigger rate: 100%
- Negative false-trigger rate: 0%

Positive cases included LP health reports, monitoring bots, fee-vs-IL analysis, Surfpool Orca discovery, supported-protocol listing, daily LP reports, Meteora DLMM strategy audits, Raydium CPMM normalization, and cross-protocol LP schemas.

Negative near-misses included Jupiter swaps, SPL token launches, Solana transfers, Anchor audits, generic Surfpool setup, Metaplex NFT uploads, token portfolio tracking, Raydium swap quotes, wallet indexing, and bridging. The skill did not over-trigger on those.

## Surfpool and no-real-money testing

Surfpool was used as a local read-only RPC target during live testing so the skill could be exercised without real funds, keypairs, or mainnet signing.

The failure-handling eval verifies the expected behavior when RPC transport fails:

- report the condition as a runtime or environment blocker, not unsupported skill behavior
- include structured error code, message, remediation, and attempted helper command
- avoid fabricated LP data
- ask only for public data or environment fixes
- preserve the read-only and no-signing posture

## Node-only tooling

The implementation uses Node scripts throughout the skill and eval harness:

- `skill/scripts/position_health.mjs`
- `skill/scripts/orca_position_fetcher.mjs`
- `skill/scripts/pool_protocol_registry.mjs`
- `skill/scripts/sdk_position_adapters.mjs`
- `skill/scripts/error_utils.mjs`
- `scripts/validate_skill.mjs`
- `scripts/scaffold_eval_workspace.mjs`
- `scripts/aggregate_eval_results.mjs`
- test scripts under `scripts/test_*.mjs`

## Residual risks called out in the implementation PR

- The Orca fetcher does not yet compute pooled token amounts from tick arrays; it emits range, fee, pool, mint, and liquidity fields and marks token amounts incomplete.
- Four non-Orca surfaces use SDK-backed read-only adapters. Their raw SDK outputs still need post-processing before every field can be passed directly into `position_health.mjs`.
- Execution remains intentionally out of scope. Transaction construction should be delegated to protocol-specific skills only after explicit user approval.
