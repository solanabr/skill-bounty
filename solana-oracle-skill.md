# solana-oracle-skill

**Repo:** https://github.com/rocfly9/solana-oracle-skill

## What it solves

Oracle misuse is the most common root cause of DeFi exploits — stale prices,
ignored confidence intervals, exponent/decimal bugs, single-source trust, and
account substitution. Existing skills (SendAI pyth/switchboard) cover SDK usage.
This skill covers the safety and correctness layer: what to check before trusting
a price on-chain or client-side.

## What it includes

- `safety-patterns.md` — staleness, confidence bounding, exponent scaling, multi-source aggregation, fallback
- `attack-vectors.md` — 10 oracle exploit classes with an audit checklist
- `pyth.md` — PriceUpdateV2 pull model, getters, Price struct, posting
- `switchboard.md` — PullFeedAccountData vs QuoteVerifier, Decimal, divergence
- `onchain-rust.md` — Anchor/Pinocchio account validation and error handling
- `client-integration.md` — TypeScript post/consume flow, keeper design
- `testing.md` — mocking prices with LiteSVM/Mollusk/Surfpool
- `resources.md` — verified doc links, SDK versions, feed registries
- 2 agents: `oracle-integration-engineer`, `oracle-security-reviewer`
- 3 commands: `/audit-oracle-usage`, `/add-price-feed`, `/verify-oracle-staleness`
- Path-scoped rules for Rust and TypeScript

## Stack

`pyth-solana-receiver-sdk` v2.0.0 · `switchboard-on-demand` v0.13.0

## Install

```bash
./install.sh
# with agents: ./install-custom.sh --agents
```
