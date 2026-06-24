# solana-tx-landing

A Claude Code / agent skill kit for reliably landing Solana transactions: compute budgets, priority fee estimation, versioned transactions + address lookup tables, retry/confirmation strategy, and Jito bundles for guaranteed landing - plus live diagnostics, four specialist agents, and an enforced TypeScript rule set.

Full implementation, reference docs, agents, commands, and a runnable demo: **[https://github.com/rohittcodes/solana-tx-landing](https://github.com/rohittcodes/solana-tx-landing)**

## Why this skill exists

The existing ecosystem skills (the Solana Foundation's official skill and the protocol-specific skills listed at solana.com/skills) cover programs, testing, security, payments, and individual DeFi protocols in depth - but none address the operational layer underneath all of it: getting an already-correct transaction to actually land on-chain, cheaply and reliably, under real network conditions. This skill fills that gap and is protocol-agnostic - useful whether you're integrating Jupiter, writing a custom Anchor program, or building a trading bot.

## What it covers

* **Simulation-driven sizing** - compute unit limits and priority fees derived from `simulateTransaction` and `getRecentPrioritizationFees`, never guessed flat constants.
* **Live diagnostics** - `/debug-stuck-tx`, `/optimize-fees`, and `/network-health` run real, read-only RPC calls against live Solana mainnet to diagnose stuck transactions and recommend fees from current network data.
* **Versioned transactions + ALTs** - fitting large transactions inside the 1232-byte packet limit using address lookup tables.
* **Retry/confirmation strategy** - blockhash-expiry-aware polling and durable nonces for long-lived transactions, with an explicit, agreed fee ceiling before any escalation loop.
* **Jito bundles** - atomic multi-transaction ordering and tip sizing for guaranteed-landing scenarios (liquidations, arbitrage, mint-at-open sniping).

## Specialist agents

Four personas instead of one do-everything agent, each scoped to a distinct moment in a transaction's lifecycle - and handing off to the others outside its scope:

| Agent | Role |
|---|---|
| `tx-landing-debugger` | Reactive - diagnoses a transaction that already failed/stuck |
| `fee-strategist` | Proactive - designs CU/fee/ALT policy before a feature ships |
| `bundle-engineer` | Jito bundle construction, tip sizing, atomic ordering |
| `tx-landing-guide` | Educational - explains the why behind blockhash expiry, fee markets, ALTs, bundles |

## Enforced coding standards

A glob-scoped TypeScript rule file (`**/*.ts`, `**/*.tsx`) auto-applies the skill's core recipes - CU sizing from simulation, fresh blockhash before signing, explicit fee ceilings, `bigint` for lamports - whenever a matching file is edited, independent of whether the skill or an agent was explicitly invoked.

## Install

**Quick (via the `skills` CLI):**
```bash
npx skills add https://github.com/rohittcodes/solana-tx-landing
```

**Quick (script, sensible defaults):**
```bash
git clone https://github.com/rohittcodes/solana-tx-landing
cd solana-tx-landing
./install.sh                    # installs skill+agents+commands+rules to ~/.claude/
./install.sh --project          # installs everything under ./.claude/ instead
./install.sh --with-foundation  # also installs solana-foundation/solana-dev-skill if missing
```

**Custom (interactive menu - choose location and components):**
```bash
./install-custom.sh
```

`CLAUDE.md` is always written to the current directory, never the global `~/.claude/CLAUDE.md` - this skill is meant to be additive, not to silently rewrite an unrelated global config. Any file the installer would overwrite is backed up first.

## Structure (in the standalone repo)

```
solana-tx-landing/
├── solana-tx-landing/
│   ├── SKILL.md                      # Core guidance + triage + default recipe
│   └── references/
│       ├── compute-budget.md
│       ├── priority-fees.md
│       ├── versioned-tx-alts.md
│       ├── retry-confirmation.md
│       ├── jito-bundles.md
│       └── simulation.md
├── agents/
│   ├── tx-landing-debugger.md
│   ├── fee-strategist.md
│   ├── bundle-engineer.md
│   └── tx-landing-guide.md
├── commands/
│   ├── debug-stuck-tx.md
│   ├── optimize-fees.md
│   └── network-health.md
├── rules/
│   └── typescript.md
├── examples/
│   ├── land-a-transaction.ts          # Runnable devnet demo (naive vs. optimized)
│   └── jupiter-reliable-swap.md       # Worked example on top of a real Jupiter integration
├── CLAUDE.md
├── install.sh
├── install-custom.sh
├── LICENSE
└── README.md
```
