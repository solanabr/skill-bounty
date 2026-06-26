---
name: tx-audit
description: Run a Solana transaction infrastructure audit. Analyzes bundle lifecycle telemetry, Yellowstone stream health, Jito tip efficiency, failure patterns, and AI agent decision quality. Produces a findings report with actionable remediation.
---

# /tx-audit Command

Runs a structured Solana transaction infrastructure audit using the `tx-operator` agent.

## Syntax

```
/tx-audit [--scope <module>] [--runs <N>] [--report]
```

## Options

| Flag | Values | Default | Effect |
|---|---|---|---|
| `--scope` | `landing`, `stream`, `bundle`, `infra`, `all` | `all` | Limit audit to one area |
| `--runs` | integer | `10` | Number of recent runs to analyze |
| `--report` | flag | off | Generate a full Markdown incident report |

## Scope → Skill Module Mapping

| `--scope` | Loads | Checks |
|---|---|---|
| `landing` | `skill/infra/transaction-landing.md` | Blockhash freshness, tip calculation, simulation, retry logic, failure classification |
| `stream` | `skill/infra/stream-intelligence.md` | Yellowstone stream budget, slot polling vs stream, ping/pong, TLS, confirmation source |
| `bundle` | `skill/infra/bundle-analysis.md` | Inflight polling, lifecycle timeline, latency deltas, MEV signals, failure taxonomy |
| `infra` | `skill/infra/infra-operator.md` | RPC health, agent decision quality, tip efficiency, incident patterns |
| `all` | All four modules | Full infrastructure audit |

## Output Format

```
/tx-audit [--scope all]

===  SOLANA TRANSACTION INFRASTRUCTURE AUDIT  ===

TRANSACTION LANDING        [SCORE: 92/100]
 ✅ Dynamic tip calculation active (Jito p75: 45,000 lamports)
 ✅ Pre-submission simulation passing
 ✅ Exponential backoff retry configured (4 attempts)
 ⚠️  Run #11: blockhash_expired at pre_submission — use CONFIRMED not FINALIZED

STREAM INTELLIGENCE        [SCORE: 100/100]
 ✅ Slot tracking via RPC polling (400ms interval) — stream budget preserved
 ✅ Yellowstone stream dedicated to tx confirmation
 ✅ Confirmation source: yellowstone_stream on 10/12 runs
 ✅ Ping/pong keep-alive implemented

BUNDLE ANALYSIS            [SCORE: 85/100]
 ✅ Inflight bundle status polling active
 ✅ Three-stage lifecycle tracking (Processed → Confirmed → Finalized)
 ✅ Avg processed→confirmed delta: 640ms (healthy)
 ⚠️  2 intentional fault injection runs classified correctly

INFRA OPERATOR             [SCORE: 95/100]
 ✅ Two-tier AI reasoning (local rules + Groq LLM chain)
 ✅ Decision output contract valid (12/12 decisions well-formed)
 ✅ Tip bounds enforced (30k–150k lamports)
 ✅ Daemon mode operational (10s polling interval)

OVERALL: 93/100 — PRODUCTION READY

FINDINGS:
 🟡 HIGH   Run #11: FORCE_EXPIRED_HASH triggered pre_submission failure — expected (fault injection test)
 🟡 HIGH   Run #12: Zero-tip micro-tip (1 lamport) caused jito_rejection — expected (fault injection test)
 🟢 PASS   Confirmation source: yellowstone_stream on all non-fault runs
 🟢 PASS   No rate_limit_exhausted failures in production runs
```

## Report Mode (`--report`)

Generates a full Markdown report equivalent to the `sentry evidence` CLI command:

```markdown
# Sentry Transaction Infrastructure Report
Generated: 2025-06-19T10:30:05Z

## Run Summary
- Total bundle runs: 12
- Landed: 10 (83%)
- Failed: 2 (intentional fault injection)

## Latency Percentiles (Processed → Confirmed)
- p50: 640ms
- p75: 820ms
- p95: 1,240ms

## AI Agent Decision Log
[Last 5 decisions with action, tip, confidence, reason]

## Failure Classification
[All failure_type entries with stage, recovery guidance]

## On-Chain Verification
[Signatures for all Landed runs]
```

## Examples

```
/tx-audit
# Full audit across all 4 infrastructure modules

/tx-audit --scope stream
# Only audit Yellowstone gRPC usage and stream health

/tx-audit --scope landing --runs 5
# Audit last 5 runs' transaction construction and submission

/tx-audit --report
# Full audit + generate downloadable Markdown evidence report
```
