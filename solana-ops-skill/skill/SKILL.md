---
name: solana-agent
description: Unified Solana agent skill hub. Routes requests to the Responsible DeFi sub-skill (trust and governance layer) or the Solana Infrastructure sub-skill (transaction landing, Yellowstone gRPC, Jito bundle analysis, autonomous infra operations). Both sub-skills are independently callable via their own commands and agents.
---

# Solana Agent Skill — Master Router

This is the unified entry point for the Solana Agent Skill.
Two sub-skills are available, each with its own modules, agent, and command.

---

## Sub-Skill Directory

```
┌────────────────────────────────────────────────────────────────────┐
│                    solana-ops-skill                                │
│                                                                    │
│   Sub-Skill 1: Responsible DeFi           Sub-Skill 2: Solana Infra│
│   ─────────────────────────────           ─────────────────────────│
│   /defi-review command                    /tx-audit command        │
│   defi-reviewer agent                     tx-operator agent        │
│                                                                    │
│   Covers:                                 Covers:                  │
│   • Admin keys & governance               • Transaction landing    │
│   • Token vesting                         • Yellowstone gRPC       │
│   • Oracle safety                         • Bundle analysis        │
│   • MEV & front-running                   • Infra operations       │
│   • Upgrade authority                     • AI decision agent      │
│   • Liquidity exit                        • RPC health monitoring  │
│   • On-chain transparency                 • Incident reports       │
└────────────────────────────────────────────────────────────────────┘
```

---

## Routing Logic

### Route to Responsible DeFi (`skill/defi/SKILL.md`) when the user asks about:
- Rug pulls, admin keys, multisig, timelocks, governance
- Token vesting schedules, cliff/linear unlock, team token lockup
- Oracle safety, Pyth V2, Switchboard, flash loan protection
- MEV, sandwich attacks, front-running, min_amount_out, slippage
- Program upgrade authority, freezing programs, DAO governance
- Pause mechanisms, liquidity exits, withdrawal guarantees
- On-chain config transparency, fee recipient events, protocol parameters
- Running a full pre-launch trust audit → `/defi-review`

### Route to Solana Infrastructure (`skill/infra/SKILL.md`) when the user asks about:
- Jito bundles, tip calculation, blockhash expiry, transaction retry
- Yellowstone gRPC, stream subscriptions, slot polling, gRPC limits
- Bundle lifecycle tracking, inflight status, commitment levels
- AI-powered tip/retry/hold decisions, autonomous agent reasoning
- RPC health monitoring, latency percentiles, failover logic
- Failure classification (blockhash_expired, jito_rejection, rate_limit_exhausted, ...)
- Generating transaction evidence reports, lifecycle JSONL telemetry
- Running a full transaction infrastructure audit → `/tx-audit`

---

## Command Reference

| Command | Sub-skill | Description |
|---|---|---|
| `/defi-review` | Responsible DeFi | Full pre-launch trust audit |
| `/defi-review --scope oracle` | Responsible DeFi | Oracle safety only |
| `/defi-review --scope admin` | Responsible DeFi | Admin governance only |
| `/defi-review --scope token` | Responsible DeFi | Vesting only |
| `/tx-audit` | Solana Infrastructure | Full transaction infrastructure audit |
| `/tx-audit --scope landing` | Solana Infrastructure | Blockhash, tip, retry analysis |
| `/tx-audit --scope stream` | Solana Infrastructure | Yellowstone stream health |
| `/tx-audit --scope bundle` | Solana Infrastructure | Bundle lifecycle, failure classification |
| `/tx-audit --scope infra` | Solana Infrastructure | RPC health, agent decisions |
| `/tx-audit --report` | Solana Infrastructure | Generate Markdown evidence report |

---

## Agent Reference

| Agent | Activated by | Role |
|---|---|---|
| `defi-reviewer` | `/defi-review` or DeFi questions | Structured DeFi trust audit against responsible-defi checklist |
| `tx-operator` | `/tx-audit` or infra questions | Autonomous transaction operations: metrics, decisions, incidents |

---

## Skill File Map

```
skill/
├── SKILL.md                     ← you are here (master router)
│
├── defi/
│   ├── SKILL.md                 ← DeFi routing hub
│   ├── admin-governance.md
│   ├── token-vesting.md
│   ├── oracle-safety.md
│   ├── mev-frontrunning.md
│   ├── upgrade-authority.md
│   ├── liquidity-exit.md
│   └── transparency.md
│
└── infra/
    ├── SKILL.md                 ← Infra routing hub
    ├── transaction-landing.md
    ├── stream-intelligence.md
    ├── bundle-analysis.md
    └── infra-operator.md
```
