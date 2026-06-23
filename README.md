# solana-oracle-skill

Oracle safety and integration skill for the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit).
Covers Pyth pull oracle and Switchboard On-Demand — on-chain (Anchor/Pinocchio) and client-side
(`@solana/kit`) — for building correct reads and auditing unsafe ones.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Why this exists

Oracle misuse is the most common root cause of DeFi exploits. The failure modes are easy to ship:
stale prices from a feed nobody refreshed, confidence intervals that get ignored during volatility,
an off-by-`10^n` exponent bug that mis-sizes every position, a single feed that's trivially manipulated,
or a caller that substitutes a different oracle account than the one you expected.

The existing SendAI `pyth` / `switchboard` skills cover SDK usage. This skill covers the safety and
correctness layer on top — what to check before trusting a number.

## What it includes

Progressively-loaded skill files (context loads only the file you need):

- **[safety-patterns.md](skill/safety-patterns.md)** — staleness, confidence bounding, exponent scaling, multi-source aggregation, fallback behavior
- **[attack-vectors.md](skill/attack-vectors.md)** — the exploit class with an audit checklist
- **[pyth.md](skill/pyth.md)** — `PriceUpdateV2` pull model, getters, `Price` struct, posting
- **[switchboard.md](skill/switchboard.md)** — `PullFeedAccountData` vs `QuoteVerifier`, Decimal, divergence
- **[onchain-rust.md](skill/onchain-rust.md)** — Anchor/Pinocchio account validation, error handling
- **[client-integration.md](skill/client-integration.md)** — TypeScript post/consume flow, keeper design
- **[testing.md](skill/testing.md)** — mocking prices with LiteSVM/Mollusk/Surfpool
- **[resources.md](skill/resources.md)** — doc links, SDK versions, feed registries

Two agents (`oracle-integration-engineer`, `oracle-security-reviewer`), three commands
(`/audit-oracle-usage`, `/add-price-feed`, `/verify-oracle-staleness`), and path-scoped rules for Rust
and TypeScript.

Current to `pyth-solana-receiver-sdk` v2.0.0 and `switchboard-on-demand` v0.13.0.

## Install

```bash
# skill + commands + rules -> ~/.claude/skills/ext/oracle-safety/
./install.sh

# with agents, Codex layout, or custom target:
./install-custom.sh --agents
./install-custom.sh --target ~/.config/agent --codex --agents
TARGET=/path/to/.claude ./install.sh
```

Idempotent. Initializes the `solana-dev-skill` submodule if reachable.

## Structure

```
solana-oracle-skill/
├── skill/
│   ├── SKILL.md
│   ├── safety-patterns.md
│   ├── attack-vectors.md
│   ├── pyth.md
│   ├── switchboard.md
│   ├── onchain-rust.md
│   ├── client-integration.md
│   ├── testing.md
│   ├── resources.md
│   └── solana-dev-skill/     # submodule
├── agents/
│   ├── oracle-integration-engineer.md
│   └── oracle-security-reviewer.md
├── commands/
│   ├── audit-oracle-usage.md
│   ├── add-price-feed.md
│   └── verify-oracle-staleness.md
├── rules/
│   ├── oracle-rust.md
│   └── oracle-typescript.md
├── install.sh
└── install-custom.sh
```

## Usage

```
/add-price-feed SOL/USD pyth anchor
/audit-oracle-usage ./programs
/verify-oracle-staleness
```

## Oracle Safety Checklist

```
[ ] Staleness   — getter enforces maximum_age / max_staleness; raw price field never read
[ ] Confidence  — conf/price gated; assets at lower bound (price−conf), debt at upper (price+conf)
[ ] Exponent    — checked/fixed-point scaling; oracle expo reconciled with token decimals
[ ] Identity    — account owner verified; feed_id / hex_id matches the intended asset
[ ] Manipulation— EMA/TWAP or multi-block for settlement; no same-slot action
[ ] Fallback    — fail-closed on unavailable/stale/diverging feed; no last-known-value reuse
```

## Relationship to the kit

- Extends [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) (core programs/frontend/IDL).
- Complements [SendAI skills](https://github.com/sendaifun/skills) (`pyth` / `switchboard` SDK integration).
- Defers generic program-security to [safe-solana-builder](https://github.com/frankcastleauditor/safe-solana-builder) / [trailofbits](https://github.com/trailofbits/skills).

## Accuracy

Every API reference in the skill links to its source in `skill/resources.md`. SDK versions, program IDs,
and feed IDs change — verify against live docs before writing code that depends on them.

## License

[MIT](LICENSE)
