## Questionnaire answers

**What skill did you build?**

tokens-xyz-skill — a Claude Code skill for the Tokens.xyz API v1. Covers canonical
token resolution, risk scoring, OHLCV price charts, trending mint discovery, curated
asset lists (LSTs, RWAs, tokenized stocks, ETFs, metals), batch market snapshots, and
error handling with retry patterns.

**What real problem does it solve?**

Every Solana app needs token intelligence — resolving mints to canonical identities,
checking if a token is safe before listing or swapping, fetching price data, and
discovering what's trending. Agents working without dedicated context consistently get
this wrong: using raw mints as grouping keys, making N+1 calls instead of batch
snapshots, not checking `ok` on include blocks before accessing data, and exposing
API keys in browser code. This skill eliminates all of those with a progressive,
token-efficient routing structure grounded in the actual API behaviour.

**Why is this novel / filling a gap?**

No existing skill in the kit covers token intelligence as a unified layer. Helius
covers infrastructure and RPC. Jupiter covers swap routing. Neither resolves mints to
canonical asset identities, scores tokens for risk, surfaces trending momentum signals,
or provides curated lists of LSTs, RWAs, and tokenized equities. Tokens.xyz fills that
gap with a single well-maintained API — and this skill makes it fully accessible to
any agent in the kit. It also pairs directly with two of the bounty seed skills:
`position-manager-skill` (canonical price charts for CLMM tracking) and
`solana-auditor-skill` (risk flags feeding into security reports).

**How is it production-grade?**

All content is derived from the Tokens.xyz API v1 documentation and live endpoint
behaviour — not from hallucinated training data. Every endpoint path, query parameter,
response shape, and limit is verified (250 mints for POST market-snapshots, 50 for GET
variant-markets). Include block failure handling (`ok: false`), singleton assetId
patterns, and the difference between `price-chart` and `ohlcv` semantics are all
documented from observed API behaviour. Includes enforced rules (rules/api-key-safety.md),
typed TypeScript patterns, chunking logic for large wallets, and exponential backoff
for rate limits.

**How does it fit the kit structure?**

Follows solana-game-skill exactly: a `skill/` folder with a `SKILL.md` entry point
that routes to six focused sub-skill files, plus `agents/`, `commands/`, and `rules/`.
Progressive loading — agents only read the sub-skill they need for the current task,
not all files at once. Ships with an `install.sh` interactive installer, a `package.json`
for `npx` distribution, and a clear README. MIT licensed and ready to be merged or
submoduled into the kit.
