# solana-tx-landing

A Claude Code / agent skill kit for reliably landing Solana transactions: compute budgets, priority fee estimation, versioned transactions + address lookup tables, retry/confirmation strategy, and Jito bundles for guaranteed landing - plus live diagnostics, four specialist agents, and an enforced TypeScript rule set.

Submitted to the [Solana AI Kit Agent Skills bounty](https://superteam.fun/earn/listing/skills) (Superteam Brasil).

## Why this skill exists
The existing Solana agent-skill ecosystem (the [Solana Foundation's official skill](https://github.com/solana-foundation/solana-dev-skill) and the dozens of community/protocol skills listed at [solana.com/skills](https://solana.com/skills)) covers programs, testing, security, payments, and individual DeFi protocols in depth - but none of them address the operational layer underneath all of it: **getting an already-correct transaction to actually land on-chain**, cheaply and reliably, under real network conditions.

This skill fills that gap. It's protocol-agnostic - useful whether you're integrating Jupiter, writing a custom Anchor program, or building a trading bot.

## Live diagnostics (not just static docs)
Two commands run real, read-only RPC calls against live Solana mainnet - verified working against `api.mainnet-beta.solana.com` before being shipped:

```
/debug-stuck-tx <signature>
```
Checks `getSignatureStatuses` + `getBlockHeight` and tells you, from real chain state, whether a transaction landed, failed on-chain, or is genuinely ambiguous (and why) - instead of guessing.

```
/optimize-fees <account1,account2,...>
```
Pulls real `getRecentPrioritizationFees` data for the accounts you're about to write to and computes a live percentile-based fee recommendation, with a ready-to-paste `ComputeBudgetProgram.setComputeUnitPrice(...)` snippet.

```
/network-health
```
Pulls real `getRecentPerformanceSamples` data (verified against live mainnet) and reports actual TPS and slot time, to give context on whether the whole network is under strain before tuning a single transaction's fee.

All three were proven end-to-end while building this, not just written and assumed correct - including a live test in Claude Code that ran `/debug-stuck-tx` against a real signature and correctly diagnosed it as finalized.

## What's covered
- [Compute budget instructions](solana-tx-landing/references/compute-budget.md) - sizing CU limits from simulation instead of guessing
- [Priority fee estimation](solana-tx-landing/references/priority-fees.md) - market-based fee estimation scoped to the accounts you're writing to, with escalation and ceiling strategy
- [Versioned transactions & Address Lookup Tables](solana-tx-landing/references/versioned-tx-alts.md) - fitting large transactions in the 1232-byte packet limit
- [Retry & confirmation strategy](solana-tx-landing/references/retry-confirmation.md) - blockhash expiry, correct polling, durable nonces for long-lived transactions
- [Jito bundles](solana-tx-landing/references/jito-bundles.md) - atomic ordering and guaranteed-landing submission for time-critical operations
- [Simulation-driven preflight](solana-tx-landing/references/simulation.md) - the workflow that ties the above together: simulate, size, then send

## Specialist agents
Four personas instead of one do-everything agent, each scoped to a distinct moment in a transaction's lifecycle:

| Agent | Role |
|---|---|
| [tx-landing-debugger](agents/tx-landing-debugger.md) | Reactive - diagnoses a transaction that already failed/stuck, using the live commands above |
| [fee-strategist](agents/fee-strategist.md) | Proactive - designs CU/fee/ALT policy *before* a feature ships |
| [bundle-engineer](agents/bundle-engineer.md) | Specialist - Jito bundle construction, tip sizing, atomic ordering |
| [tx-landing-guide](agents/tx-landing-guide.md) | Educational - explains the *why* behind blockhash expiry, fee markets, ALTs, bundles |

Each agent explicitly hands off to the others when a question falls outside its scope.

## Enforced coding standards
[rules/typescript.md](rules/typescript.md) is a glob-scoped rule file (`**/*.ts`, `**/*.tsx`) that auto-applies the skill's core recipes - CU sizing from simulation, fresh blockhash before signing, explicit fee ceilings, `bigint` for lamports - whenever a matching file is edited, independent of whether the skill or an agent was explicitly invoked.

## Runnable demo & worked example
- [examples/land-a-transaction.ts](examples/land-a-transaction.ts) - a real, runnable devnet demo comparing a naive send against this skill's optimized pipeline (simulate → size CU → live fee → bounded confirmation). `cd examples && npm install && npm run demo`.
- [examples/jupiter-reliable-swap.md](examples/jupiter-reliable-swap.md) - a worked example showing this skill layered on top of a real Jupiter swap integration (verified against live Jupiter API responses), since the value here is complementing protocol skills, not replacing them.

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

## Structure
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
│   ├── tx-landing-debugger.md        # Reactive diagnosis
│   ├── fee-strategist.md             # Proactive policy design
│   ├── bundle-engineer.md            # Jito bundle specialist
│   └── tx-landing-guide.md           # Educational
├── commands/
│   ├── debug-stuck-tx.md             # Live signature diagnosis (real RPC calls)
│   ├── optimize-fees.md              # Live fee recommendation (real RPC calls)
│   └── network-health.md             # Live network congestion snapshot (real RPC calls)
├── rules/
│   └── typescript.md                 # Glob-scoped, auto-applied coding standards
├── examples/
│   ├── land-a-transaction.ts         # Runnable devnet demo (naive vs. optimized)
│   ├── package.json
│   ├── README.md
│   └── jupiter-reliable-swap.md      # Worked example on top of a real protocol integration
├── CLAUDE.md                         # Project config + agent routing table
├── install.sh
├── install-custom.sh
├── LICENSE
└── README.md
```

## Contributing
1. Fork the repository
2. Create a feature branch
3. Ensure updates reflect current Solana mainnet behavior (CU limits, fee market mechanics, and Jito infrastructure change over time - cite what's current, not what's remembered)
4. Submit a pull request

## License
MIT
