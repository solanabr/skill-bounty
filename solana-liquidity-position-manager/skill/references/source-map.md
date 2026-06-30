# Source Map

Use these primary or protocol-owned sources before making protocol-specific claims.

## Orca

- Orca docs: https://docs.orca.so/
- Orca Whirlpools repo: https://github.com/orca-so/whirlpools
- Orca Whirlpools Position account source: https://github.com/orca-so/whirlpools/blob/main/programs/whirlpool/src/state/position.rs
- Orca Whirlpools Whirlpool account source: https://github.com/orca-so/whirlpools/blob/main/programs/whirlpool/src/state/whirlpool.rs
- Orca generated TypeScript client package metadata: https://registry.npmjs.org/@orca-so%2Fwhirlpools-client
- Orca Rust SDK docs: https://docs.rs/orca_whirlpools

Key facts:
- Orca positions use concentrated liquidity and can be managed through Whirlpools SDKs.
- Orca docs emphasize managing positions and concentrated capital efficiency.
- The Orca Whirlpools repository contains the program and SDK packages.
- The Orca `Position` account source defines a 216-byte Anchor account layout with whirlpool, position mint, liquidity, tick indexes, fee checkpoints, fee owed, and three reward-info records.
- The Orca `Whirlpool` account source defines a 653-byte Anchor account layout with tick spacing, current tick, liquidity, token mints/vaults, fee growth, and reward-info records.
- `@orca-so/whirlpools-client` exposes generated `decodePosition` and `decodeWhirlpool` functions used by the CI-enforced SDK cross-check.
- `skill/scripts/orca_live_position_review.py` uses Solana `getAccountInfo` to fetch a user-provided Orca Position account and its decoded linked Whirlpool account; it does not use broad scans or transaction methods.
- Orca docs describe earning yield through concentrated liquidity positions, earning trading fees, and choosing concentrated capital efficiency or full-range passive positions.

## Raydium

- CLMM docs: https://docs.raydium.io/products/clmm
- CLMM math: https://docs.raydium.io/algorithms/clmm-math
- Raydium CLMM repo: https://github.com/raydium-io/raydium-clmm

Key facts:
- Raydium CLMM liquidity is deposited into price ranges based on ticks.
- Positions earn fees only while price is in range.
- Tick spacing depends on fee tier, and position ticks must align to spacing.
- Raydium CLMM math docs explain sqrt-price, tick lattice, fee-growth accumulators, and liquidity-to-amount calculations.

## Meteora

- Meteora docs: https://docs.meteora.ag/get-started
- DLMM developer docs entry: https://docs.meteora.ag/
- Meteora DLMM SDK: https://github.com/MeteoraAg/dlmm-sdk
- Meteora DLMM Data API pools endpoint: https://dlmm.datapi.meteora.ag/pools

Key facts:
- Meteora DLMM uses discrete price bins.
- DLMM has dynamic, volatility-aware fees and zero-slippage swaps within a bin.
- Meteora docs expose agent-oriented tooling such as CLI/MCP surfaces.
- Meteora docs describe DLMM as concentrated liquidity in discrete price bins with native onchain limit-order behavior.
- The DLMM SDK README documents `getActiveBin` and `getPositionsByUserAndLbPair`.
- The Meteora Data API exposes pool-level context used by `skill/scripts/meteora_live_pool_review.py`; this is not a user-position account proof.

## AI Kit Fit

- Solana AI Kit: https://github.com/solanabr/solana-ai-kit
- Reference skill: https://github.com/solanabr/solana-game-skill

## Solana JSON-RPC Intake

- Public clusters and RPC endpoints: https://solana.com/docs/references/clusters
- `getSlot`: https://solana.com/docs/rpc/http/getslot
- `getAccountInfo`: https://solana.com/docs/rpc/http/getaccountinfo
- `getMultipleAccounts`: https://solana.com/docs/rpc/http/getmultipleaccounts
- `getTokenAccountBalance`: https://solana.com/docs/rpc/http/gettokenaccountbalance
- `getTokenAccountsByOwner`: https://solana.com/docs/rpc/http/gettokenaccountsbyowner
- `getProgramAccounts`: https://solana.com/docs/rpc/http/getprogramaccounts

Key facts:
- Solana public RPC endpoints exist for Mainnet, Devnet, and Testnet.
- The current Solana clusters reference includes both `https://api.mainnet.solana.com` and `https://api.mainnet-beta.solana.com` for mainnet compatibility.
- Public endpoints are rate-limited and not intended for production applications.
- `getSlot` gives a freshness anchor for the node response.
- `getAccountInfo` returns account metadata/state or `null` when the account is not found.
- `getMultipleAccounts` returns metadata/state for a bounded list of accounts.
- `getTokenAccountBalance` returns the balance for a known SPL token account.
- `getTokenAccountsByOwner` can enumerate token accounts for a user-owned wallet or a specific mint.
- `getProgramAccounts` supports `dataSize` and `memcmp` filters; `skill/scripts/orca_wallet_position_discovery.py` uses a bounded Orca Position-account lookup with `dataSize: 216` and `position_mint` at byte offset 40.

## User Pain And Production Operations

- Solana StackExchange CLMM price extraction: https://solana.stackexchange.com/questions/23727/extract-price-from-account-notifications
- Orca FAQ: https://docs.orca.so/support/faqs
- Uniswap developer fees concept: https://developers.uniswap.org/docs/get-started/concepts/fees
- Google SRE monitoring guidance: https://sre.google/sre-book/monitoring-distributed-systems/
- Google SRE workbook monitoring: https://sre.google/workbook/monitoring/

Key implications:
- CLMM/DLMM monitoring needs freshness checks and protocol-aware decoding.
- Concentrated liquidity UX should explain active-liquidity fee accrual and range state plainly.
- Alerting should wake humans for action, not produce noisy status spam.
- Production workflows need explicit symptoms, impact, checks, safe response, and escalation.
