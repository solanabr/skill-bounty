# Solana Position Manager Skill

**Submission type:** seeded skill upgrade
**Skill name:** `solana-position-manager`
**Implementation PR:** https://github.com/solanabr/position-manager-skill/pull/7
**Implementation branch:** https://github.com/danielAsaboro/position-manager-skill/tree/feat/solana-position-manager-skill
**Source seed repo:** https://github.com/solanabr/position-manager-skill
**License:** MIT

## What it does

`solana-position-manager` gives coding agents a read-only operating layer for Solana LP positions across five pool surfaces:

- Orca Whirlpools
- Raydium CLMM
- Raydium CPMM
- Meteora DLMM
- Meteora DAMM v2

The skill helps agents produce LP health reports, design monitoring bots, reconcile fees versus impermanent loss, audit strategy risk, and plan rebalance guardrails before any transaction is built.

## Problem solved

Solana builders can already find protocol-specific SDK examples. The recurring unsolved problem is operating an LP position safely after it exists:

- should the position hold, harvest, compound, widen, shift, split, reduce, or exit?
- is it near a tick/bin edge or already inactive?
- are fees beating impermanent loss, churn, and execution costs?
- is RPC/oracle data fresh enough to trust?
- should an agent stop instead of creating an execution path?

This skill sits above protocol SDK skills as the cross-protocol judgment layer. It is intentionally read-only first and treats execution as a later, explicit handoff.

## What is included

The implementation PR adds a full skill package:

- Progressive `skill/SKILL.md` router
- Focused references for LP workflow, protocol fields, risk model, report shape, and production bot checklist
- Node-only helper scripts:
  - `skill/scripts/position_health.mjs`
  - `skill/scripts/orca_position_fetcher.mjs`
  - `skill/scripts/pool_protocol_registry.mjs`
  - `skill/scripts/sdk_position_adapters.mjs`
  - `skill/scripts/error_utils.mjs`
- Dependency-free Orca Whirlpool read-only JSON-RPC discovery
- SDK-backed read-only adapter guidance for Raydium CLMM/CPMM and Meteora DLMM/DAMM v2
- Normalized example snapshots for all five surfaces
- Slash commands, specialist agent, read-only safety rule, installer, README, and MIT license
- Eval prompts, trigger queries, eval scaffolding, grader-compatible outputs, and benchmark aggregation

## Bounty fit

| Criterion | Evidence |
| --- | --- |
| Usefulness | Solves recurring LP operation decisions for builders running concentrated and dynamic liquidity positions. |
| Novelty | Fills the seeded `position-manager-skill` gap with a cross-protocol LP operating layer rather than another protocol SDK wrapper. |
| Quality | Includes runnable Node helpers, local tests, fake RPC fetcher tests, structured error handling, external model evals, and trigger evals. |
| Fit | Matches the Solana AI Kit skill shape: progressive `SKILL.md`, references, scripts, commands, agents, rules, installer, README, and MIT license. |

## Safety posture

The skill is read-only by default:

- no seed phrases
- no private keys
- no keypair files
- no ready-to-sign transactions unless the user explicitly asks for execution later through a protocol-specific skill

If a data fetch fails, helper scripts return structured JSON errors. The agent must report the attempted command, `error_code`, message, remediation, and required public data or environment fix. It must not fabricate LP state or give a confident rebalance recommendation after failed data access.

## Review path

Start with the implementation PR:

https://github.com/solanabr/position-manager-skill/pull/7

Then review:

- `skill/SKILL.md` for routing and read-only posture
- `skill/references/protocols.md` for five-surface protocol coverage
- `skill/scripts/` for deterministic helper tooling
- `examples/` for normalized snapshots
- `evals/evals.json` and `evals/trigger-queries.json` for evaluation coverage
- `evals/external-summary.json` for final external model eval results
- `EVAL_REPORT.md` for live Surfpool and external eval notes

Detailed validation evidence is in [`evidence.md`](./evidence.md).
