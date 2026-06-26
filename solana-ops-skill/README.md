# solana-ops-skill

A unified Claude Code skill covering **two critical layers** of Solana development that no
existing skill addresses — the **trust and governance layer** of DeFi protocol design, and the
**transaction operations layer** of live mainnet infrastructure.

> **Two sub-skills. One install. Two commands. Eleven knowledge modules.**

---

## The Gap This Skill Fills

```
 EXISTING ECOSYSTEM                        THIS SKILL FILLS
 ─────────────────────                     ────────────────
 solana-dev-skill    → exploit prevention  ✅ DeFi trust layer (skill/defi/)
 trailofbits         → code auditing       ✅ Infra operations (skill/infra/)
 safe-solana-builder → Anchor patterns
 qedgen              → formal verification

 None of the above cover:
  • Can the protocol team rug users?          ← Responsible DeFi
  • Why did my Jito bundle not land?          ← Solana Infrastructure
  • Should I retry, hold, or submit now?      ← Solana Infrastructure
  • How do I monitor my stream health?        ← Solana Infrastructure
```

---

## Sub-Skill 1 — Responsible DeFi

**The trust layer.** Every pattern in this sub-skill targets the question:
*"Can users trust this protocol's design — not just its code?"*

Existing security skills prevent hackers from exploiting your code.
This sub-skill prevents **you** from accidentally (or intentionally) harming your users.

### What Gets Covered

| Rug Vector | Module | Patterns |
|---|---|---|
| Admin key drains liquidity unilaterally | `admin-governance.md` | Squads v4 multisig, 48h timelock CPI, parameter bounds |
| Team dumps tokens on TGE | `token-vesting.md` | VestingAccount struct, cliff/linear schedule, revoke guard |
| Flash loan manipulates oracle price | `oracle-safety.md` | Pyth V2 `PriceFeed`, Switchboard, circuit breaker, dual-oracle |
| Users sandwiched on every swap | `mev-frontrunning.md` | `min_amount_out`, commit-reveal scheme, deadline guard |
| Deployer replaces audited program | `upgrade-authority.md` | `set_upgrade_authority`, Squads transfer, program freeze |
| Users paused while team exits | `liquidity-exit.md` | Symmetric pause, bounded fees, permissionless withdrawal path |
| Fee recipient silently changed | `transparency.md` | `ProtocolConfig` PDA, on-chain events, README template |

### How to Use It

**Full pre-launch trust audit:**
```
/defi-review
```
Produces: findings report (🔴 Critical / 🟡 High / 🟢 Pass / ⬜ N/A) + checklist % + READY/NOT READY verdict.

**Scoped audits:**
```
/defi-review --scope oracle      # Is this oracle integration safe for a lending protocol?
/defi-review --scope admin       # Can an admin unilaterally drain this pool?
/defi-review --scope token       # Is the team token lockup enforceable on-chain?
/defi-review --scope upgrade     # Can the deployer silently replace the audited program?
/defi-review --scope mev         # Are users protected from sandwich attacks?
/defi-review --scope liquidity   # Can users always withdraw, even during a pause?
/defi-review --scope transparency # Are protocol parameters verifiable on-chain?
```

**Ask Claude directly:**
```
"Check my admin key setup for rug pull vectors"
"Write me a Squads v4 CPI wrapper for this admin instruction"
"Is this oracle integration safe for a lending protocol?"
"What vesting schedule should team tokens use at a $2M FDV launch?"
"How do I freeze my program upgrade authority before mainnet?"
"Why is a symmetric pause required — write the Anchor implementation"
"Generate an on-chain ProtocolConfig PDA for my DEX fee parameters"
```

### Trust Stack Reference

```
Most Trusted                                              Least Trusted
─────────────────────────────────────────────────────────────────────
  Frozen program  →  DAO + timelock  →  Multisig  →  Single EOA
  On-chain bounds →  On-chain config →  Docs      →  Goodwill
```

> A protocol that *could* rug users will be treated as one that *will*.

---

## Sub-Skill 2 — Solana Infrastructure

**The operations layer.** Every pattern in this sub-skill is derived from
**Sentry** — a production-tested Solana transaction stack with 12 verified
on-chain mainnet bundle submissions and live Yellowstone gRPC confirmation.

> Sentry live dashboard: https://sentryy.vercel.app/
> Docs: https://sentry-doc.vercel.app/

This sub-skill teaches agents what it takes to build a transaction stack that
reliably lands bundles, monitors its own health, and makes autonomous decisions.

### What Gets Covered

| Area | Module | What it teaches |
|---|---|---|
| **Transaction landing** | `transaction-landing.md` | Dynamic Jito tip calculation (p75 floor), pre-submission simulation, transaction construction, exponential backoff retry (2s/4s/6s/8s), failure classification |
| **Yellowstone gRPC** | `stream-intelligence.md` | Stream budget management, slot polling via RPC (400ms), ready-channel pattern, ping/pong keep-alive, TLS configuration, timeout wrapping, confirmation source tagging |
| **Bundle analysis** | `bundle-analysis.md` | Three-stage lifecycle tracking (Processed→Confirmed→Finalized), Jito inflight polling, latency interpretation, MEV signal reading, JSONL telemetry schema |
| **Infra operations** | `infra-operator.md` | Two-tier AI reasoning (local rules + Groq LLM chain), autonomous tip/retry/hold decisions, RPC health monitoring, daemon mode, incident report generation |

### How to Use It

**Full infrastructure audit:**
```
/tx-audit
```
Produces: scored audit across all 4 modules + findings list + PRODUCTION READY verdict.

**Scoped audits:**
```
/tx-audit --scope landing    # Why is my bundle not landing? Tip/blockhash/simulation check
/tx-audit --scope stream     # Is my Yellowstone stream being wasted on slot polling?
/tx-audit --scope bundle     # What do my lifecycle latencies say about network health?
/tx-audit --scope infra      # Are my AI agent decisions sound? Is my RPC healthy?
/tx-audit --report           # Generate a judge-ready Markdown evidence report
```

**Ask Claude directly:**
```
"Why did my Jito bundle fail with jito_rejection at the submission stage?"
"Write me a dynamic tip calculator using the Jito p75 floor API"
"My Yellowstone stream connects but disconnects after 30s — what's wrong?"
"How do I open a gRPC stream BEFORE submitting a transaction?"
"Explain the processed_at → confirmed_at delta in my lifecycle log"
"Should I submit, retry, or hold given this lifecycle_log.jsonl?"
"Build a two-tier AI agent that decides tip adjustments from lifecycle telemetry"
"Write a Rust exponential backoff retry for Jito rate limiting (-32097)"
"What does rpc_polling_fallback in my confirmation_source field mean?"
"Generate an incident report from my agent_decisions.jsonl"
```

### Infrastructure Decision Pipeline

```
Observe                    Analyze                   Reason                   Act
────────                   ───────                   ──────                   ───
lifecycle_log.jsonl   →    landedRate           →    Local rules engine   →   submit
Jito tip floor API         avgDeltaMs                Groq LLM chain       →   retry
Solana getSlot             failureTypes         →    (two-tier)           →   hold
                           p75/p95 lamports
```

### Production Evidence (from Sentry)

| Metric | Value |
|---|---|
| Total bundle runs | 12 mainnet |
| Successful landings | 10 (83%) |
| Confirmation source | `yellowstone_stream` on all production runs |
| Avg processed→confirmed | ~640ms |
| Intentional fault runs classified | 2 (`blockhash_expired`, `zero_tip`) |
| AI agent decisions logged | 12 structured JSONL records |

---

## What Makes This an AI Skill — Not Just Docs

Static security checklists and audit reports are **passive** — they tell you what is wrong and
leave you to fix it alone. This is an **active, executable AI skill**:

| Capability | Security Docs & Audits | `solana-ops-skill` |
| :--- | :--- | :--- |
| **Code generation** | Shows you the pattern. You write the code. | **Writes the implementation:** Squads CPI wrappers, vesting schedules, retry loops, stream subscriptions — on demand. |
| **Inline prevention** | Applied post-development (expensive to fix). | **Correct-by-construction:** coding rules load automatically, preventing trust and infra bugs before they are written. |
| **Continuous auditing** | One-time snapshot before launch. | **Every commit:** run `/defi-review` or `/tx-audit` in pre-commit hooks to catch regressions. |
| **Contextual decisions** | Rigid binary rules. | **Stage-aware:** recommends a 3/5 multisig for an MVP, a timelock+DAO for TVL > $5M. |
| **Operational intelligence** | None. | **AI-driven tip/retry/hold decisions** from live lifecycle telemetry. |

---

## Installation

### Recommended: Custom Install

```bash
git clone https://github.com/SamuelOluwayomi/solana-ops-skill
cd solana-ops-skill
./install-custom.sh
```

The custom installer:
- Detects if `solana-dev-skill` is already installed and skips reinstalling it
- Lets you choose install location (`~/.claude/skills/` or `./.claude/skills/`)
- Lets you choose where to place `CLAUDE.md`

### Standard Install (CI / Automation)

```bash
./install.sh        # Interactive with prompts
./install.sh -y     # Non-interactive, all defaults
```

**Standard defaults:**
- Location: `~/.claude/skills/`
- Installs both `solana-dev` (dependency) and `solana-ops` skills
- Copies `CLAUDE.md` to `~/.claude/`

### One-liner

```bash
curl -fsSL https://raw.githubusercontent.com/SamuelOluwayomi/solana-ops-skill/main/install.sh | bash
```

---

## Command Reference

| Command | Sub-skill | What it does |
|---|---|---|
| `/defi-review` | Responsible DeFi | Full 7-point pre-launch trust audit |
| `/defi-review --scope admin` | Responsible DeFi | Admin key and multisig governance audit |
| `/defi-review --scope token` | Responsible DeFi | Token vesting enforceability audit |
| `/defi-review --scope oracle` | Responsible DeFi | Oracle safety and flash loan protection audit |
| `/defi-review --scope mev` | Responsible DeFi | MEV and front-running protection audit |
| `/defi-review --scope upgrade` | Responsible DeFi | Program upgrade authority audit |
| `/defi-review --scope liquidity` | Responsible DeFi | Liquidity exit guarantee audit |
| `/defi-review --scope transparency` | Responsible DeFi | On-chain parameter transparency audit |
| `/tx-audit` | Solana Infrastructure | Full 4-module transaction infrastructure audit |
| `/tx-audit --scope landing` | Solana Infrastructure | Blockhash, tip calculation, Jito submission, retry |
| `/tx-audit --scope stream` | Solana Infrastructure | Yellowstone gRPC efficiency and health |
| `/tx-audit --scope bundle` | Solana Infrastructure | Bundle lifecycle, latency deltas, failure classification |
| `/tx-audit --scope infra` | Solana Infrastructure | RPC health, AI agent decisions, incident patterns |
| `/tx-audit --report` | Solana Infrastructure | Generate downloadable Markdown evidence report |

---

## Repository Structure

```
solana-ops-skill/
├── CLAUDE.md                         ← Solana full-stack agent persona
├── README.md
├── install.sh                        ← Standard installer (-y flag)
├── install-custom.sh                 ← Interactive installer with smart detection
│
├── skill/
│   ├── SKILL.md                      ← Master router (dispatches between sub-skills)
│   │
│   ├── defi/                         ← Sub-skill 1: Responsible DeFi (7 modules)
│   │   ├── SKILL.md                  ← DeFi routing hub
│   │   ├── admin-governance.md       ← Squads multisig, timelock, parameter bounds
│   │   ├── token-vesting.md          ← VestingAccount, cliff/linear, revoke guard
│   │   ├── oracle-safety.md          ← Pyth V2, Switchboard, circuit breaker
│   │   ├── mev-frontrunning.md       ← min_amount_out, commit-reveal, deadline
│   │   ├── upgrade-authority.md      ← Program freeze, DAO governance transfer
│   │   ├── liquidity-exit.md         ← Symmetric pause, permissionless withdrawal
│   │   └── transparency.md           ← ProtocolConfig PDA, on-chain events
│   │
│   └── infra/                        ← Sub-skill 2: Solana Infrastructure (4 modules)
│       ├── SKILL.md                  ← Infra routing hub
│       ├── transaction-landing.md    ← Jito submission, tips, simulation, retry
│       ├── stream-intelligence.md    ← Yellowstone gRPC, slot polling, ping/pong
│       ├── bundle-analysis.md        ← Lifecycle tracking, latency, failure taxonomy
│       └── infra-operator.md         ← AI agent, two-tier reasoning, RPC monitoring
│
├── agents/
│   ├── defi-reviewer.md              ← Structured DeFi trust audit agent
│   └── tx-operator.md                ← Autonomous transaction operations agent
│
├── commands/
│   ├── defi-review.md                ← /defi-review command definition
│   └── tx-audit.md                   ← /tx-audit command definition
│
└── rules/
    ├── defi-rust.md                  ← Auto-loaded DeFi Anchor/Rust coding rules
    └── infra-rust.md                 ← Auto-loaded infra Rust/TypeScript coding rules
```

---

## Default Tool Stack

| Layer | Choice |
|---|---|
| DeFi Programs | Anchor 0.31+ |
| Multisig | Squads v4 |
| Oracle (primary) | Pyth V2 (`pyth_solana_receiver_sdk`) |
| Oracle (secondary) | Switchboard v3 |
| Tx Engine | Rust + Tokio async |
| gRPC client | `yellowstone-grpc-client` v12.1.0+solana.3.1.9 |
| Bundle engine | Jito Block Engine (`mainnet.block-engine.jito.wtf`) |
| AI reasoning | Local rules engine + Groq LLM chain |
| Testing | LiteSVM, Mollusk |
| Frontend | @solana/kit + @solana/react-hooks |

---

## Related Skills

| Skill | Layer | Relationship |
|---|---|---|
| [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) | Exploit prevention | Recommended dependency — covers reentrancy, overflow, signer checks |
| `solana-ops-skill` (this) | **Trust + Operations** | Extends solana-dev-skill with governance and transaction ops |

---

## License

MIT — see [LICENSE](LICENSE)

---

Maintained by [SamuelOluwayomi](https://github.com/SamuelOluwayomi) · Submitted to [Superteam Brasil Bounty](https://superteam.fun/earn/listing/skills)
