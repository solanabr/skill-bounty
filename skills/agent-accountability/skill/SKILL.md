---
name: agent-accountability
description: Give an autonomous Solana agent a tamper-evident decision ledger with a Solana anchor path and a provable, outcome-grounded calibration score. Use when a builder says "give my trading/agent a verifiable decision log," "prove what my agent decided and why," "score my agent's calibration / track record," "anchor my agent's decisions on-chain," or "benchmark my agent against the market and real outcomes." Extends solana-dev-skill; delegates program/test/security fundamentals to it.
---

# Agent Accountability Skill

> **Extends**: `solana-dev` — Core Solana development (programs, frontend, testing, security). The installers place it as a sibling skill at `../solana-dev/SKILL.md`.

Answers the one question other skills don't: **"Can I prove what my agent decided, why, and whether it's actually any good?"**

## What This Skill Is For

Use this skill when the user asks for:

### Tamper-evident decision logging
- Record an agent's decision (conviction + inputs + rationale) **before** it acts
- An append-only, hash-chained ledger where editing any past entry breaks verification
- A `verify-chain` routine and public, linked self-corrections (reversals)

### Outcome-grounded calibration (the differentiator)
- Score recorded convictions against **real outcomes** — without placing a trade
- Brier score (calibration), **edge over the market-implied probability**, and a rolling Sharpe-style track record
- Benchmark against Jupiter Predict market prices + resolutions

### On-chain anchoring
- Periodically commit the ledger's chain head on-chain so history is tamper-evident against an immutable timestamp once the anchor transaction is actually sent
- Demo path: SPL Memo (cheap, universal). Production paths: minimal PDA, compressed state

### Reading / exposing the track record
- Expose the read path as an MCP tool so a human can ask an assistant "is my agent trustworthy?" live

### Program / frontend / testing / security fundamentals (Delegate to Core Skill)
- Anchor / Pinocchio programs → installed `solana-dev` core skill
- Client/test/security fundamentals → core skill

## Default Stack Decisions (Opinionated)

See the dated table in the project README. In brief (verified 2026-06-30):
- **Client SDK**: `@solana/kit` 6.10.0 (Node ≥ 20.18.0) — latest compatible with `@solana-program/memo` 0.11.2
- **Anchor (demo)**: `@solana-program/memo` 0.11.2 — program id from `MEMO_PROGRAM_ADDRESS`, never hardcoded
- **Calibration data**: Jupiter Predict REST `https://api.jup.ag/prediction/v1` (US/SK IP-blocked — fetch is isolated from scoring)
- **MCP**: `@modelcontextprotocol/sdk` 1.29.0
- **Hashing**: SHA-256 over canonical JSON (Node `crypto`)

## Operating Procedure

### 1. Classify the task

| Layer | Examples | Skill File |
|-------|----------|------------|
| Decision schema + hash chain | record a verdict, verify integrity, reversal | [verdict-and-chain.md](verdict-and-chain.md) |
| Calibration scoring | Brier, edge, Sharpe, reliability | [calibration-scoring.md](calibration-scoring.md) |
| Market benchmark data | Jupiter Predict prices/resolutions, geo-block | [jupiter-predict-adapter.md](jupiter-predict-adapter.md) |
| On-chain anchor | Memo demo, PDA/compressed production | [onchain-anchor.md](onchain-anchor.md) |
| MCP / x402 / SAID / reversal | expose or extend the system | [integrations.md](integrations.md) |
| Threat model | what tampering is/isn't detected | [security.md](security.md) |
| Program/test/security core | Anchor, Pinocchio, LiteSVM | solana-dev-skill (delegate) |

### 2. Pick the agent

| Task | Agent | Model |
|------|-------|-------|
| System design (ledger + calibration + anchor) | accountability-architect | opus |
| Implement schema/chain/anchor | ledger-engineer | sonnet |
| Scoring math + market benchmarking | calibration-analyst | sonnet |

### 3. Build the spine before any optional integration
Verdict schema → canonical JSON → hash chain → `verify-chain` → on-chain anchor → calibration scoring.
Only then consider the optionals: MCP, reversal, x402 pay-per-verify, and the reputation attestation are
shipped; the on-chain push of that attestation to a registry is roadmap (see [integrations.md](integrations.md)).

### 4. Apply the non-negotiables
- **No hardcoding**: program ids, RPC urls, API keys, amounts, mints are env/config with documented defaults.
- **Read-only scoring runs globally**: fetching (geo-blocked) and scoring (pure) are separate modules.
- **No mocks as real**: any "real outcome" claim is backed by captured data with provenance; sample fixtures are labeled.
- **Two-strike rule**: if a build/test/verify step fails twice on the same cause, STOP and ask.

### 5. Deliverables
Exact files changed; package deps; build/test commands; for any on-chain example, a real explorer-linkable signature.

---

## Progressive Disclosure (Read When Needed)

### This addon
- [verdict-and-chain.md](verdict-and-chain.md) — verdict schema, canonical JSON, hash chain, verify, reversal
- [calibration-scoring.md](calibration-scoring.md) — Brier, edge-over-market, Sharpe, reliability bins
- [jupiter-predict-adapter.md](jupiter-predict-adapter.md) — REST endpoints, price→probability, geo-block handling, capture
- [onchain-anchor.md](onchain-anchor.md) — Memo demo + PDA/compressed production paths
- [integrations.md](integrations.md) — MCP, reversal, x402 pay-per-verify, reputation attestation (go); on-chain registry push (roadmap)
- [security.md](security.md) — threat model and guarantees
- [resources.md](resources.md) — verified links

### Core (from solana-dev-skill)
- `../solana-dev/SKILL.md` after install — programs, frontend, testing, security

---

## Task Routing Guide

| User asks about... | Primary file |
|--------------------|--------------|
| Record a decision / verdict schema | verdict-and-chain.md |
| Tamper-evidence / hash chain / verify | verdict-and-chain.md |
| Self-correction / reversal entry | verdict-and-chain.md, integrations.md |
| Is my agent any good / calibration / Brier | calibration-scoring.md |
| Beat the market / edge / implied probability | calibration-scoring.md, jupiter-predict-adapter.md |
| Jupiter Predict API / resolutions | jupiter-predict-adapter.md |
| US/South Korea geo-block | jupiter-predict-adapter.md |
| Anchor on-chain / Memo | onchain-anchor.md |
| PDA / compressed-state anchor | onchain-anchor.md |
| Expose to an assistant / MCP | integrations.md |
| Pay-per-verify / x402 | integrations.md (shipped) |
| Reputation attestation (registry evidence) | integrations.md (shipped) |
| SAID / agent registry on-chain push | integrations.md (roadmap) |
| Threat model / guarantees | security.md |
| **Anchor / Pinocchio program** | solana-dev-skill |
| **Program testing (LiteSVM/Mollusk)** | solana-dev-skill |
| **Security review (programs)** | solana-dev-skill |

---

## Commands

| Command | Description |
|---------|-------------|
| /scaffold-ledger | Drop the hash-chained decision ledger into a project |
| /score-agent | Score recorded convictions vs real outcomes (Brier, edge, Sharpe) |
| /verify-chain | Recompute the chain and detect tampering |
| /anchor-root | Anchor the chain head to devnet via Memo and print the signature |

## Agents

| Agent | Purpose |
|-------|---------|
| **accountability-architect** | System design: ledger + calibration + anchor strategy |
| **ledger-engineer** | Implement verdict schema, canonical JSON, hash chain, anchor |
| **calibration-analyst** | Scoring math, market benchmarking, interpreting scores |
