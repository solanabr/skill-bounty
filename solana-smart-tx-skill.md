# solana-smart-tx-skill

**Repo**: https://github.com/wy150150/solana-smart-tx-skill

## Problem it solves

Solana developers building on-chain applications routinely lose transactions to blockhash expiry, validator congestion, and suboptimal submission timing. No existing AI skill in the ecosystem covers the full transaction lifecycle — from real-time Geyser slot monitoring to Jito Bundle assembly, dynamic tip pricing, and AI-driven self-healing retries.

## What it includes

- **`skill/overview.md`** — Three-pillar architecture: Geyser real-time perception, Jito Bundle delivery, AI-driven self-healing loop
- **`skill/jito_bundle.md`** — Jito Block Engine integration, dynamic tip account rotation (never hardcoded), atomic Bundle assembly with correct tip-last ordering, simulation before submission
- **`skill/timing_geyser.md`** — Sub-slot latency monitoring via Yellowstone gRPC (`nice-grpc`, no NAPI binaries), pre-sending window algorithm to hit early-slot leader targets
- **`skill/priority_fees.md`** — Distinguishes Compute Budget priority fees from Jito Tips; queries live tip-floor percentiles (25th/50th/75th/95th) from the Jito API; micro-lamport unit conversion guide
- **`skill/ai_retry.md`** — Gemini 2.5 Flash structured JSON classifier for four failure categories (ENV_EXPIRED, BUSINESS_BLOCK, BID_FAILED, LOGIC_ERROR); exponential backoff retry loop; regex fallback for when the LLM is rate-limited
- **`skill/gotchas.md`** — Devnet Jito downtime fallback patterns, Landed Slot confirmation lag, Compute Unit bloat, account write-lock contention

## Differentiators

**Full-stack transaction pipeline coverage** — No other skill in the ecosystem combines real-time Geyser slot-timing, Jito Bundle packing, and AI-powered failure triage into a single progressive skill. Each sub-module loads independently to keep context-window cost low.

**Born from production code** — The skill is extracted directly from a working TypeScript implementation (`solana-smart-tx-stack`) that runs Yellowstone gRPC subscriptions, Jito Bundle submissions with dynamic tips, and a Gemini-based self-healing agent on Solana Devnet/Testnet.

**Cross-domain** — Covers infra (gRPC, compute budgets), DeFi trading patterns (MEV protection, slippage retries), and AI agent tooling (structured LLM function-calling for failure classification).

## License

MIT
