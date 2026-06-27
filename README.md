# Solana AI Kit Skill Bounty — Submission

This repo contains my submission for the Solana AI Kit Skill Bounty.

## Submitted Skill

### [solana-oracle-skill](./skills/solana-oracle-skill)

A Claude Code / Codex skill that teaches any coding agent to integrate **price oracles** into Solana programs and apps **safely** — Pyth (Hermes/pull) and Switchboard On-Demand.

Reading a price is easy; *trusting* it is where protocols get drained. This skill makes validation the main event, not an afterthought:

> What must be true before a price is allowed to drive money — and how do I enforce it on-chain?

It covers the full pull-oracle flow (fetch → post/verify → consume) and centers the five mandatory checks: **account authenticity, staleness, confidence/dispersion, exponent scaling, and manipulation resistance.**

Includes:

- Progressive `skill/SKILL.md` router with focused modules: overview, Pyth, Switchboard, on-chain consumption, and a dedicated `validation-security.md`.
- A `/integrate-oracle` command and an `oracle-engineer` agent (validation-first).
- Runnable, dependency-pinned TypeScript readers for Pyth and Switchboard — the Pyth reader is **tested live against Hermes** (SOL/USD) and applies the same validation the on-chain code must.
- Anchor (Rust) read+validate patterns for both providers, current to the 2026 stack.
- MIT licensed, structured to match the reference `solana-game-skill`.

## Why It Fills a Gap

Every lending market, perp DEX, stablecoin, and structured product on Solana depends on an external price — yet the kit has **no dedicated oracle skill**. The core dev skill documents the client API surface, not how to *consume an oracle correctly*. The result is the recurring, exploited failure modes this skill prevents:

- reading a raw price with no staleness / confidence / owner check
- hardcoding `10^8` instead of reading the feed exponent
- trusting an account the caller supplied
- using a single-block AMM/LP spot price for liquidations
- falling back to a stale/default value when the fresh one is missing

Cross-domain (lending, perps, stables, options, prediction markets) and something builders reach for the moment money depends on a price.

## Usage

To include this skill in the Solana AI Kit:

```bash
git submodule add https://github.com/Yasin9494/solana-oracle-skill.git skills/solana-oracle-skill
```

Or install it directly into Claude Code:

```bash
git clone https://github.com/Yasin9494/solana-oracle-skill.git
cd solana-oracle-skill
./install.sh
```

Try the live-tested reader:

```bash
cd solana-oracle-skill/scripts
npm install
npx tsx read-pyth-price.ts          # SOL/USD by default; prints value + validation verdict
```

## License

MIT
