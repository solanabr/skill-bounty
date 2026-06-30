# solana-safe-trade-skill

Four-gate pre-trade safety check for Solana agents — composes Jupiter Token List allowlist, Pyth/Birdeye reference-price sanity, DexScreener pool depth + 24h volume, and Jupiter v6 routability into a single `checkTokenSafety(mint)` verdict that gates a swap on. Pattern proven in production on BSC since June 2026; this is the Solana port.

**Repo:** https://github.com/thisyearnofear/solana-safe-trade-skill
**License:** MIT
**Author:** @thisyearnofear — Superteam Brasil Solana AI Kit bounty
