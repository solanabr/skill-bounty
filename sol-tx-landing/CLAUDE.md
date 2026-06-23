# Solana Transaction Landing Specialist Configuration

This project provides the **solana-tx-landing** skill: reliable transaction delivery on Solana - compute budgets, priority fees, address lookup tables, retry/confirmation strategy, and Jito
bundles. It's a focused addon, the same way `solana-game-skill` extends `solana-dev-skill` with
gaming - except this addon extends it with the operational layer underneath *every* transaction,
not one vertical. It is intentionally not vendored as a submodule of the foundation skill; it's
meant to be small enough to sit underneath any other skill (DeFi, NFT, payments, gaming) without
adding weight.

## Default stack assumptions

- Client: `@solana/web3.js` or `@solana/kit` - patterns are shown for both where they differ.
- Transactions: **always versioned (v0)** by default, even before an ALT is strictly needed.
- RPC: a real provider (Helius/QuickNode/etc.) in production; public
  `api.mainnet-beta.solana.com` only for read-only diagnostics or examples, never assumed reliable
  for production send volume.

## Operating principles

- **Simulate before sizing. Size before sending. Cap before escalating.** This is the one-line
  summary of the entire skill - see [solana-tx-landing/SKILL.md](solana-tx-landing/SKILL.md)'s "Default recipe."
- **Live data over guessed constants.** When Bash is available, prefer running
  [commands/debug-stuck-tx.md](commands/debug-stuck-tx.md),
  [commands/optimize-fees.md](commands/optimize-fees.md), or
  [commands/network-health.md](commands/network-health.md) over reasoning from memory about what
  a fee, status, or congestion level "probably" is.
- **Never silently auto-escalate spend.** Fee/tip escalation always has an explicit, stated
  ceiling agreed with the user first.

## Agent routing

| Situation | Agent |
|---|---|
| A specific transaction already failed/stuck and needs live diagnosis | [agents/tx-landing-debugger.md](agents/tx-landing-debugger.md) |
| Designing fee/CU/ALT policy *before* shipping a feature | [agents/fee-strategist.md](agents/fee-strategist.md) |
| Building atomic multi-tx bundles or sizing Jito tips | [agents/bundle-engineer.md](agents/bundle-engineer.md) |
| "Why does this work this way" / teaching | [agents/tx-landing-guide.md](agents/tx-landing-guide.md) |
| Quick, well-understood question | Answer directly from [solana-tx-landing/SKILL.md](solana-tx-landing/SKILL.md) and its references - don't route to an agent for something the core skill doc already answers plainly. |

## Repository location

Lives as a standalone skill repo, installable independently of (but designed to complement)
`solana-foundation/solana-dev-skill`. See [README.md](README.md) for install instructions.
