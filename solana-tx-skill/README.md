# Solana Transaction Reliability Skill for Claude Code

A Claude Code / Codex skill addon for **landing Solana transactions reliably** — the most common operational failure builders hit on mainnet.

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill)

## The problem it solves

Getting a transaction *built* is easy and well-covered. Getting it *confirmed on mainnet* — without dropping, expiring, under-budgeting compute, mis-bidding priority fees into a per-account fee market, or silently landing-and-reverting — is where teams burn hours and lamports. Most projects reinvent a flaky send-and-pray loop, and most existing tooling addresses only one slice (a priority-fee helper here, a Jito bundle snippet there).

**This is the entire reliability layer, not a slice of it.** One skill that owns the full lifecycle — compute right-sizing, account-scoped fee estimation, blockhash-lifetime-aware retries, simulation, Jito bundles, durable nonces, lookup tables, and *diagnosing* a failure after the fact — and knows when to reach for each. It is **cross-domain** by construction: it sits across RPC infrastructure, fee markets, and MEV (Jito), which is exactly the seam where naive code breaks.

## What makes it SOTA (not just another docs skill)

Most skills are markdown. This one is **markdown + a tested, runnable, tooled implementation** (`examples/reliable-send/`):

- **A drop-in primitive** — `reliableSend()` implements the whole pipeline so builders adopt the correct path instead of copying a snippet.
- **A pure, unit-tested core** — the risky decisions (CU sizing, fee clamping with a mandatory ceiling, failure classification) are isolated and covered by a **passing vitest suite**, with a **strict typecheck against the real `@solana/kit` types**. "Tested and accurate" isn't a claim here; it's `npm test`.
- **`tx-doctor`** — a CLI that ingests a live signature and *automatically* runs the "why didn't it land" decision tree, printing the category (transient/deterministic/config) and the exact fix. The skill's diagnosis prose is backed by an executable.
- **An error→fix lookup table** so an agent recognizes any real error string instantly.

Dry-run / read-only by default — nothing spends funds without an explicit signer.

## Overview

This is an **addon** to the core Solana development skill. It adds a transaction-reliability layer and delegates program authoring, wallet/framework setup, and security review to `solana-dev-skill`.

```
┌──────────────────────────────────────────────────────────────────┐
│                  solana-tx-skill (addon)                           │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │  Transaction Reliability                                       │ │
│  │  ├── Fee fundamentals (base/priority, local fee markets)       │ │
│  │  ├── Compute budget (simulate → right-size CU)                 │ │
│  │  ├── Priority fees (Helius / native, account-scoped)          │ │
│  │  ├── Send + confirm + retry (blockhash lifetime)              │ │
│  │  ├── Jito bundles (atomic, MEV-protected, revert protection)  │ │
│  │  ├── Versioned tx + Address Lookup Tables                     │ │
│  │  ├── Durable nonces (offline / delayed signing)               │ │
│  │  ├── Simulation (validate before spend)                       │ │
│  │  └── Reliability checklist + "why didn't it land" tree        │ │
│  └──────────────────────────────────────────────────────────────┘ │
│                              │ references                          │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │  solana-dev-skill (core)                                       │ │
│  │  ├── Programs (Anchor, Pinocchio)                             │ │
│  │  ├── Frontend (framework-kit, kit↔web3 interop)              │ │
│  │  ├── Testing (LiteSVM, Mollusk, Surfpool)                    │ │
│  │  └── Security (program + client)                             │ │
│  └──────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

## What's included

### Skills (progressive — loaded only when needed)

| File | Covers |
|------|--------|
| [skill/SKILL.md](skill/SKILL.md) | Router + the standard send pipeline |
| [skill/fundamentals.md](skill/fundamentals.md) | Fee model, CU, local fee markets, limits |
| [skill/compute-budget.md](skill/compute-budget.md) | Right-sizing CU limit/price (Kit + legacy) |
| [skill/priority-fees.md](skill/priority-fees.md) | Fee estimation (Helius / native / providers) |
| [skill/sending-and-confirming.md](skill/sending-and-confirming.md) | Send, confirm, retry, blockhash lifetime |
| [skill/jito-bundles.md](skill/jito-bundles.md) | Bundles, tips, revert protection, statuses |
| [skill/versioned-tx-luts.md](skill/versioned-tx-luts.md) | v0 transactions + Address Lookup Tables |
| [skill/durable-nonces.md](skill/durable-nonces.md) | Offline / delayed signing |
| [skill/simulation.md](skill/simulation.md) | Validate before sending; decode errors |
| [skill/checklist.md](skill/checklist.md) | Build checklist + diagnosis decision tree |
| [skill/error-reference.md](skill/error-reference.md) | Error string/code → category → cause → fix |
| [skill/resources.md](skill/resources.md) | Source-of-truth links |

### Agents
| Agent | Purpose |
|-------|---------|
| [agents/tx-optimizer.md](agents/tx-optimizer.md) | Design/refactor a production send pipeline |
| [agents/tx-debugger.md](agents/tx-debugger.md) | Root-cause a dropped/failed transaction |

### Commands
| Command | Purpose |
|---------|---------|
| `/diagnose-tx` | Diagnose why a signature/error didn't land |
| `/audit-send-path` | Audit a repo's sending code against the checklist |

### Rules
| Rule | Scope |
|------|-------|
| [rules/typescript-tx.md](rules/typescript-tx.md) | TS guardrails for transaction-sending code |

## Default stack (June 2026)

- **SDK**: `@solana/kit` (web3.js v2) + `@solana-program/compute-budget` / `@solana-program/system`; `gill` as a lighter wrapper. Legacy `@solana/web3.js` v1 only for existing v1 codebases.
- **Infra**: any RPC with HTTP + (ideally) WebSocket; Helius/Triton/QuickNode for fee estimation; Jito Block Engine for bundles.

### Runnable reference & tooling (`examples/reliable-send/`)

```bash
cd examples/reliable-send
npm install
npm run typecheck     # strict tsc against the real @solana/kit types
npm test              # vitest — pure-core suite (CU sizing, fee clamp, diagnosis)
# diagnose a failure (offline):
npx tsx bin/tx-doctor.ts --err '{"InstructionError":[1,"ComputeBudgetExceeded"]}'
# diagnose a live signature:
SOLANA_RPC_URL=https://your-rpc npx tsx bin/tx-doctor.ts <signature>
```

See [examples/reliable-send/README.md](examples/reliable-send/README.md).

## Installation

Standard (installs core `solana-dev-skill` + this addon into `~/.claude/skills/`):

```bash
git clone https://github.com/<you>/solana-tx-skill.git
cd solana-tx-skill
./install.sh
```

Custom location / addon-only:

```bash
./install-custom.sh --help
```

Then ask your agent things like:

- "My swaps keep dropping on mainnet — fix my send path."
- "Right-size compute units and add an account-scoped priority fee with a ceiling."
- "I need this arb to be atomic — set up a Jito bundle."
- "Why didn't signature `5x…` land?" (`/diagnose-tx`)
- "Audit our transaction-sending code." (`/audit-send-path`)

## Design principles

- **Progressive / token-efficient** — `SKILL.md` routes; each `.md` loads only when its task is in play.
- **Accurate to the 2026 stack** — Kit factories, current Jito endpoints, current fee mechanics.
- **No slop, no bloat** — focused files, real working snippets, source-of-truth links, no opaque executables.
- **Safe defaults** — hard fee ceilings, stop-on-deterministic-error, confirm at `confirmed`/`finalized`.

## License

MIT — see [LICENSE](LICENSE). Ready to be merged or submoduled into the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit).
