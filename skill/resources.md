# Resources

Verify versions, program IDs, and feed IDs here before writing code. These links are canonical; the
specific values at write time may have changed.

## Pyth

- Docs: https://docs.pyth.network
- Best practices (confidence bounds, staleness, EMA, same-block guidance): https://docs.pyth.network/price-feeds/best-practices
- Program addresses per cluster: https://docs.pyth.network/price-feeds/contract-addresses/solana
- Feed ID registry: https://docs.pyth.network/price-feeds/core/price-feeds · https://www.pyth.network/developers/price-feed-ids
- Hermes: https://hermes.pyth.network
- `pyth-solana-receiver-sdk`: https://docs.rs/pyth-solana-receiver-sdk
- `@pythnetwork/pyth-solana-receiver`: https://www.npmjs.com/package/@pythnetwork/pyth-solana-receiver
- Pyth Lazer (verify Solana consumer SDK support before use): https://docs.pyth.network

Verified 2026-06: receiver SDK v2.0.0. `PriceUpdateV2` has three getters only — no `get_ema_price_no_older_than`.
Mainnet receiver program `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ`, price-feed program
`pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT`. Re-confirm at the contract-addresses link above.

## Switchboard

- Docs: https://docs.switchboard.xyz
- On-Demand feeds: https://docs.switchboard.xyz/product-documentation/data-feeds
- `switchboard-on-demand`: https://docs.rs/switchboard-on-demand · https://crates.io/crates/switchboard-on-demand
- `@switchboard-xyz/on-demand`: https://www.npmjs.com/package/@switchboard-xyz/on-demand
- Examples + queue/feed pubkeys: https://github.com/switchboard-xyz/sb-on-demand-examples
- Explorer: https://ondemand.switchboard.xyz

Verified 2026-06: crate v0.13.0. Module paths:
`switchboard_on_demand::on_demand::accounts::pull_feed::PullFeedAccountData`,
`...::oracle_quote::quote_verifier::QuoteVerifier`, `...::oracle_quote::quote::OracleQuote`.
Note: the validity helper is spelled `is_result_vaild` (verbatim — crate typo). Confirm `QuoteVerifier`
finalizer (`verify_instruction_at`) and the streaming product name ("Surge") against live docs before use.

## Testing harnesses

- LiteSVM: https://github.com/LiteSVM/litesvm
- Mollusk: https://github.com/anza-xyz/mollusk
- Surfpool: https://github.com/txtx/surfpool

## Related skills

- [solana-dev-skill](solana-dev-skill/skill/SKILL.md) — programs, frontend, IDL, deploy, testing setup
- SendAI `pyth` / `switchboard` (SDK integration): https://github.com/sendaifun/skills
- safe-solana-builder (generic program security): https://github.com/frankcastleauditor/safe-solana-builder
- trailofbits: https://github.com/trailofbits/skills
- Solana AI Kit: https://github.com/solanabr/solana-ai-kit
