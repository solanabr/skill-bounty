---
name: solana-oracle-safety
description: Safely integrate and consume on-chain price oracles (Pyth + Switchboard) on Solana. Covers reading and posting prices on-chain (Anchor/Pinocchio) and client-side (@solana/kit), confidence-bounded valuation, liquidation/AMM/perp/lending logic, and auditing for staleness, confidence-interval, exponent-scaling, and manipulation bugs. Extends solana-dev-skill; delegates generic program/frontend/IDL/deploy work and raw SDK mechanics to it, and generic program-security to safe-solana-builder / trailofbits.
user-invocable: true
---

# Solana Oracle Safety & Integration Skill

> Extends [solana-dev-skill](solana-dev-skill/skill/SKILL.md). Non-oracle programs/frontend/IDL/deploy → core. Generic security → safe-solana-builder.

## What This Skill Is For

Use this skill when the user asks for:

### Consuming a price
- Reading a **Pyth** price (`PriceUpdateV2`, pull oracle) on-chain (Rust/Anchor/Pinocchio) or client-side
- Reading a **Switchboard On-Demand** feed (`PullFeedAccountData` or `QuoteVerifier`)
- Valuing collateral, debt, LP positions, or settlement prices **conservatively** (confidence-bounded)
- Building or fixing liquidation, perp, lending, or AMM logic whose safety depends on a price

### Posting / cranking updates
- Posting Pyth `PriceUpdateV2` updates (pull from Hermes → post → consume atomically)
- Submitting and verifying Switchboard oracle quotes
- Designing a keeper/crank, and accounting for the CU + rent cost of updates

### Reviewing & hardening
- Auditing a codebase for unsafe oracle reads (missing staleness/conf/exponent checks, single-source
  trust, same-block flash-loan exposure, account substitution)
- Choosing/aggregating across providers and designing fail-closed fallbacks
- Testing oracle-dependent logic with mocked price accounts (LiteSVM / Mollusk / Surfpool)

### Delegate to core (`solana-dev-skill`)
- Generic Anchor/Pinocchio program scaffolding → core
- IDL generation, web3.js→kit migration, deploy → core (`/generate-idl-client`, `/migrate-web3`, `/deploy`)
- Generic (non-oracle) program-security audit → safe-solana-builder / trailofbits

## Default Stack Decisions (Opinionated)

| Decision | Choice | Why |
|----------|--------|-----|
| Pyth integration | `pyth-solana-receiver-sdk` **v2.x**, pull model | Current Solana receiver model; always `get_price_no_older_than` |
| Switchboard integration | `switchboard-on-demand` **v0.13.x** | Prefer `QuoteVerifier` for new code; `PullFeedAccountData` to consume an existing feed account |
| On-chain framework | Anchor by default; Pinocchio when CU-critical | Delegate framework setup to core; this skill adds the safety layer |
| Client | `@solana/kit` (web3.js v2) | Legacy `@solana/web3.js` v1 only for existing code; migration → core |
| Valuation | Always confidence-bounded | Lower bound for assets held, upper bound for debt; **never raw `price`** |
| Staleness | Always enforced via the SDK getter | Never read the raw price field; pass a `maximum_age` / `max_staleness` |
| Manipulation resistance | EMA/TWAP or multi-block for liquidation triggers | Never act on a single spot read in the slot it was posted (flash-loan defense) |
| Failure mode | Fail-closed | Pause or use a fallback; never silently reuse a last-known price for solvency |

## Operating Procedure

### 1. Classify the task

| Question | Routes to |
|----------|-----------|
| Which provider? Pyth or Switchboard? | [pyth.md](pyth.md) / [switchboard.md](switchboard.md) |
| On-chain (Rust) or client (TS)? | [onchain-rust.md](onchain-rust.md) / [client-integration.md](client-integration.md) |
| Building, or auditing/reviewing? | engineer agent / [attack-vectors.md](attack-vectors.md) + reviewer agent |
| Does it consume a price at all? | **Always also load [safety-patterns.md](safety-patterns.md)** |

### 2. Pick the right skill file(s)
Use the [Task Routing Guide](#task-routing-guide) below. Any task that reads or trusts a price also loads
[safety-patterns.md](safety-patterns.md).

### 3. Pick the right agent

| Task type | Agent | Model |
|-----------|-------|-------|
| Implement a read/post correctly | oracle-integration-engineer | sonnet |
| Audit/review oracle usage | oracle-security-reviewer | opus |

### 4. Apply the safety layer
Every price-consuming change must pass the **Oracle Safety Checklist**:

- [ ] **Staleness** — uses a getter that enforces `maximum_age`/`max_staleness`; never reads the raw price field
- [ ] **Confidence** — gates on `conf/price`; values assets at lower bound, debt at upper bound
- [ ] **Exponent/decimals** — scales via checked/fixed-point math; reconciles oracle expo with token decimals
- [ ] **Source identity** — verifies the account owner + `feed_id`/feed pubkey matches the intended asset
- [ ] **Manipulation** — uses EMA/TWAP or multi-block confirmation for liquidation/settlement; no same-slot action
- [ ] **Fallback** — defined fail-closed behavior when the feed is unavailable or out of bounds

### 5. Add tests
Inject mock price accounts with chosen `price/conf/expo/publish_time` (or `Decimal`/slot) and assert
**fail-closed** on every edge case. See [testing.md](testing.md).

### 6. Deliverables
- Files changed with diffs
- Oracle Safety Checklist ticked with a one-line note per item
- Tests covering stale, wide-confidence, and exponent edge cases

---

## Progressive Disclosure (Read When Needed)

### Oracle Safety (this skill)

- [safety-patterns.md](safety-patterns.md) — **the core.** Staleness, confidence-bounding, exponent math, multi-source aggregation, fallback. **Read for any price-consuming task.**
- [attack-vectors.md](attack-vectors.md) — the oracle exploit class: flash-loan manipulation, stale-price selection, single-source trust, decimal confusion, account substitution — each mapped to its defense. The audit checklist.

### Providers

- [pyth.md](pyth.md) — Pyth pull oracle: `PriceUpdateV2`, feed IDs, getters, the `Price` struct, EMA, posting, CU cost.
- [switchboard.md](switchboard.md) — Switchboard On-Demand: `PullFeedAccountData` vs `QuoteVerifier`, median/quorum, `Decimal`, divergence signals.

### Layers

- [onchain-rust.md](onchain-rust.md) — reading prices in Anchor and Pinocchio programs; account validation as security; CU budget; error mapping.
- [client-integration.md](client-integration.md) — fetching/posting from TypeScript with `@solana/kit`; Hermes / crank flow; read-only client gating.

### Testing & Reference

- [testing.md](testing.md) — simulating oracle prices with LiteSVM / Mollusk / Surfpool; the edge-case matrix; time/slot control.
- [resources.md](resources.md) — verified links to Pyth/Switchboard docs, SDK repos, and feed registries. **Re-verify APIs and feed IDs here before writing code.**

### Core Solana Dev (from solana-dev-skill)

[solana-dev-skill](solana-dev-skill/skill/SKILL.md) — programs, frontend, IDL, deploy, testing.

---

## Task Routing Guide

| User asks about… | Primary skill file | Also load |
|------------------|--------------------|-----------|
| "read a Pyth price" / `PriceUpdateV2` / feed ID | [pyth.md](pyth.md) | [safety-patterns.md](safety-patterns.md), [onchain-rust.md](onchain-rust.md) |
| "Switchboard feed" / On-Demand / pull feed | [switchboard.md](switchboard.md) | [safety-patterns.md](safety-patterns.md), [onchain-rust.md](onchain-rust.md) |
| "is my price stale / safe / manipulable?" | [safety-patterns.md](safety-patterns.md) | [attack-vectors.md](attack-vectors.md) |
| liquidation / perp / lending / collateral value | [safety-patterns.md](safety-patterns.md) | [attack-vectors.md](attack-vectors.md), provider file |
| "post / crank a price update" | provider file | [client-integration.md](client-integration.md) |
| reading a price inside an Anchor/Pinocchio program | [onchain-rust.md](onchain-rust.md) | [safety-patterns.md](safety-patterns.md), provider file |
| fetch/post a price from TypeScript / frontend | [client-integration.md](client-integration.md) | provider file, [safety-patterns.md](safety-patterns.md) |
| "audit my oracle usage" / oracle security review | [attack-vectors.md](attack-vectors.md) | [safety-patterns.md](safety-patterns.md) |
| testing / mocking oracle prices | [testing.md](testing.md) | provider file |
| "which oracle?" / fallback / aggregate two oracles | [safety-patterns.md](safety-patterns.md) | both provider files |
| feed IDs, program IDs, doc links | [resources.md](resources.md) | — |
| generic Anchor/Pinocchio/TS setup, IDL, deploy | **delegate → solana-dev-skill** | — |
| generic (non-oracle) program-security audit | **defer → safe-solana-builder / trailofbits** | — |

---

## Commands

| Command | Description |
|---------|-------------|
| `/audit-oracle-usage [path]` | Scan a codebase for unsafe oracle reads/posts and produce a severity-ranked findings report |
| `/add-price-feed <asset> <pyth\|switchboard> <anchor\|pinocchio\|client>` | Scaffold a correct, safety-checked price read + a test |
| `/verify-oracle-staleness [path]` | Fast pass/fail check that every read enforces a staleness bound and a confidence gate |

## Agents

| Agent | Purpose |
|-------|---------|
| **oracle-integration-engineer** | Implement correct, safety-checked oracle reads/posts across Rust + TypeScript |
| **oracle-security-reviewer** | Audit oracle usage against the exploit-class catalog; produce a findings report |

---

## Related skills

- [solana-dev-skill](solana-dev-skill/skill/SKILL.md) — non-oracle programs, frontend, IDL, deploy
- SendAI `pyth` / `switchboard` — SDK product integration
- `safe-solana-builder` / `trailofbits` — generic (non-oracle) program-security
