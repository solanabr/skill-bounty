# Changelog

All notable changes to `solana-api-skill` are documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/); this
project uses [Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-06-30

First draft. The comprehension layer for making any Solana/crypto API
first-call-correct.

### Added
- **The spine** — `skill/SKILL.md` plus the four-job method files:
  - `discovery.md` — pick the right endpoint/method among many.
  - `access-and-auth.md` — place the credential the docs don't explain; scope/host gating.
  - `first-call-correct.md` — placement, units, idempotency, enums, identity.
  - `drift.md` — re-comprehend when the API changes instead of hand-patching.
- **Marquee playbooks** with verified `❌ wrong → ✅ correct` first calls:
  - `apis/helius.md` — RPC + DAS; named-object vs positional-array params; key in the URL.
  - `apis/jupiter.md` — quote → swap; atomic base units; `slippageBps`; echo the whole quote.
  - `apis/clmm.md` — Orca / Raydium / Meteora; pool-vs-position-vs-mint identity; ticks ≠ prices.
- **Power-path** — `gecko-surf-power-path.md`: point `gecko-surf` at any OpenAPI for
  first-call-correct MCP tools.
- `agents/api-comprehension-engineer.md`, `commands/comprehend-api.md`,
  `rules/first-call.md`.
- Copy-only `install.sh`, `README.md`, `SUBMISSION.md`, `LICENSE` (MIT), `VERSION`.

### Notes
- API specifics verified against official docs / live calls on 2026-06-30. Items
  that could not be fully verified firsthand are marked `<!-- VERIFY -->` in-file.
