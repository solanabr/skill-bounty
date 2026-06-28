---
name: solana-governance
description: >
  Use when the user works with Solana DAO governance on SPL Governance / Realms —
  authoring proposals, decoding and risk-reviewing an existing proposal, moving
  funds from a DAO treasury, configuring voting parameters or voter-weight plugins
  (VSR), or testing governance end-to-end on devnet. Trigger phrases: "DAO",
  "Realms", "SPL Governance", "create a proposal", "explain this proposal",
  "treasury transfer", "voting power", "voter stake registry", "council vote",
  "upgrade authority via DAO", "multisig vs DAO".
user-invocable: true
license: MIT
compatibility: Node 18+, TypeScript 5+, @solana/web3.js ^1.95 (NOT v2), Rust toolchain optional
metadata:
  author: solana-governance-skill contributors
  version: "2026.06"
  stack-verified: 2026-06
---

# Solana Governance Skill (SPL Governance / Realms)

The on-chain governance layer most Solana DAOs actually run on. This skill turns a
coding agent into a careful governance engineer: it **authors** proposals that
simulate clean before they are submitted, **decodes and risk-reviews** any
proposal before a vote, operates DAO **treasuries** safely, and configures
**voting** and **voter-weight plugins** — with a hard discipline around the one
failure mode that defines this domain: *a malformed proposal can pass a vote and
then silently brick on execution, with no recourse.*

## What This Skill Is For

- **Proposal authoring** — build an executable proposal (treasury transfer, program
  upgrade, config change, parameter update) using the live Realms SDK, with a
  mandatory `simulateTransaction` gate before sign-off.
- **Proposal analysis** — fetch any proposal by address, decode every wrapped
  instruction to human-readable form, and flag red flags (unknown program IDs,
  upgrade-authority changes, mint-authority transfers, large treasury outflows).
- **Treasury operations** — derive a DAO's native SOL treasury and token accounts,
  build transfers that only execute after a passed vote, and decide when a Squads
  multisig is the better tool than a full DAO.
- **Voting & plugins** — set voting thresholds, vote tipping, cool-off, hold-up time;
  integrate or interpret voter-weight plugins (Voter Stake Registry).
- **Testing** — stand up a throwaway realm on devnet and run create → deposit →
  vote → execute end-to-end before touching mainnet.

## Default Stack Decisions (Opinionated, verified 2026-06)

| Layer | Choice | Notes |
|---|---|---|
| TypeScript SDK | **`@realms-today/spl-governance@^0.3.33`** | Active Mythic-Project fork. The old `@solana/spl-governance@0.3.28` is **abandoned — do not use**. Verify latest on npm before pinning. |
| Web3 | `@solana/web3.js@^1.95` | SDK peer-deps `^1.22`; **no v2.x path** — do not use web3.js v2 with this SDK. |
| Borsh / superstruct | `borsh@^0.3.1`, `superstruct@^0.15.2` | Pinned by the SDK and conflict with modern Solana deps — isolate/pin to avoid silent deserialization failures. |
| Voter-weight plugin | `@blockworks-foundation/voter-stake-registry-client` | VSR is the production-stable plugin. Civic/QV plugins are `beta` — treat as experimental. |
| Rust crate (reference) | `spl-governance = "4.0.0"` | `[minimal maintenance]`; source moved to `Mythic-Project/solana-program-library`. Prefer the TS SDK over hand-deserializing accounts. |
| Shared program ID | `GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw` | The shared Realms instance. **[VERIFIED] on-chain 2026-06** (executable, owner `BPFLoaderUpgradeab1e…`). Note the `…xNjdXpP`**`PC`**`VZw` double-P — the single-P variant some docs show returns `null` on-chain. Still read the program ID from *your* realm; custom deployments exist. |
| Test instance | `GTesTBiEWE32WHXXE2S4XbZvA5CrEc4xs6ZgRe895dP` | Test deployment. |

> **Version honesty rule.** Package versions and program IDs drift. This skill marks
> facts with confidence: **[VERIFIED]** (source-checked 2026-06), **[VERIFY]** (most
> likely true, confirm at runtime), **[OPEN]** (unknown — do not assert). Never
> upgrade a **[VERIFY]**/**[OPEN]** item to a stated fact without checking the source.

## Operating Procedure

Follow these five steps on every governance task:

1. **Classify the request** against the Task Routing Guide below and open *only* the
   one or two `.md` files you need. Do not load the whole skill.
2. **Pin the program version first.** Before building or decoding anything, resolve
   `getGovernanceProgramVersion(connection, programId)`. Passing the wrong version
   silently corrupts account layouts. (See `architecture.md`.)
3. **Implement** from the relevant topic file. For anything that constructs a
   transaction, build the instructions but **do not sign yet**.
4. **Gate on simulation.** For any proposal authoring or treasury action, run the
   simulate-before-submit gate (`references/sdk-reference.md` → "Simulate gate").
   If `simulateTransaction` returns a non-null `err`, **stop and report** — never
   submit. For decoding tasks, run the red-flag checklist in `proposal-analysis.md`.
5. **Deliver with risk notes.** State what executes, on whose authority (governance
   PDA vs native treasury), the hold-up delay, and any **[VERIFY]/[OPEN]** items the
   user must confirm on-chain. Apply the safety rule in `rules/governance-safety.md`.

## Progressive Disclosure — load only what the task needs

| File | Open it when the task involves… |
|---|---|
| `architecture.md` | Program IDs, versions, account model (Realm/Governance/Proposal/TokenOwnerRecord), the proposal lifecycle and states |
| `proposal-authoring.md` | Building/creating a proposal, inserting instructions, sign-off, the simulate gate, draft vs binding |
| `proposal-analysis.md` | Fetching + decoding an existing proposal, explaining it in plain language, detecting red flags before a vote |
| `treasury-ops.md` | Native SOL treasury & token accounts, treasury transfers via proposal, Squads-vs-DAO decisions |
| `voter-weight-plugins.md` | Voting params (thresholds, tipping, cool-off), VSR and other voter-weight plugins, true voting power |
| `testing-devnet.md` | End-to-end devnet test, local validator clone of the program, CI for governance flows |
| `references/sdk-reference.md` | Exact SDK function signatures, the proposal-build flow, the simulate gate code |
| `references/instruction-discriminators.md` | Decoding raw instruction bytes for known programs (SPL Token, System, BPF Loader, Anchor) |
| `references/pitfalls.md` | The full failure-mode catalog and the runtime-verification open-questions list |

## Task Routing Guide

| User request (natural language) | Primary file | Agent / Command |
|---|---|---|
| "Create a proposal to send X from the treasury" | `proposal-authoring.md` + `treasury-ops.md` | `/create-proposal`, `/treasury-transfer` |
| "What does this proposal actually do? Is it safe?" | `proposal-analysis.md` | `/explain-proposal`, `proposal-analyst` |
| "Decode the instructions in proposal `<addr>`" | `proposal-analysis.md` + `references/instruction-discriminators.md` | `proposal-analyst` |
| "Propose a program upgrade through the DAO" | `proposal-authoring.md` + `references/instruction-discriminators.md` | `governance-architect` |
| "Set up our DAO's voting rules / thresholds" | `voter-weight-plugins.md` + `architecture.md` | `governance-architect` |
| "We use VSR — what's our real voting power?" | `voter-weight-plugins.md` | `proposal-analyst` |
| "Move the treasury / what are our treasury accounts?" | `treasury-ops.md` | `/treasury-transfer` |
| "Should we use a DAO or a Squads multisig?" | `treasury-ops.md` | `governance-architect` |
| "Test our governance flow before mainnet" | `testing-devnet.md` | — |
| "Why is our proposal stuck in Executing?" | `references/pitfalls.md` (ghost proposals) | `proposal-analyst` |

## Commands & Agents

- **Commands:** `/create-proposal`, `/explain-proposal`, `/treasury-transfer`
- **Agents:** `governance-architect` (opus — DAO design, voting parameters, upgrade
  strategy), `proposal-analyst` (sonnet — decode + risk-assess proposals and voting power)

## Delegates To (sibling kit skills)

- **`solana-dev`** — Anchor/program fundamentals, RPC, keypairs, base transactions.
- **`squads`** — when a multisig is the right tool instead of (or alongside) a DAO.
- **`crypto-legal`** — securities/regulatory questions about tokens and DAOs. This
  skill is engineering-only; it does not give legal advice.

## Hard Stops (refuse or escalate)

- Never sign or submit a proposal/treasury transaction whose `simulateTransaction`
  returns an error.
- Never present a proposal's `description_link` as ground truth — decode the actual
  instruction bytes and reconcile.
- Never hardcode a program ID, PDA seed, or package version marked **[VERIFY]/[OPEN]**
  into a production path without source/on-chain confirmation.
- Treat any `programId` inside a proposal instruction that is not in a known allowlist
  as potentially malicious until proven otherwise.
