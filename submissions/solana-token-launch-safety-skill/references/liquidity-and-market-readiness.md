# Liquidity And Market Readiness

Use this when reviewing pool setup, launch venue compatibility, price ranges, LP custody, and post-launch monitoring.

## Liquidity Readiness

- Confirm the launch venue supports the token program and extensions.
- Rehearse pool creation on devnet or a safe staging environment when possible.
- Record initial inventory, quoted price, range, slippage expectations, and LP token custody.
- Document whether LP tokens are retained, locked, burned, or governed.
- Prepare a public explanation for any transfer fees, hooks, restrictions, or unusual behavior.

## Compatibility Checks

- Wallets: send, receive, display, and transaction signing with selected extensions.
- DEX or pool: create pool, swap both directions, add/remove liquidity, fee accounting.
- Indexers and explorers: supply, holders, transfers, metadata, and decimals display correctly.
- Custodians or CEXs: do not assume Token-2022 support without written confirmation.

## Monitoring

- Watch mint supply, authority state, holder count, pool liquidity, failed transfers, metadata resolution, and suspicious admin transactions.
- Set alert thresholds before launch.
- Keep a rollback/communication plan for UI, docs, and liquidity issues.

## Red Flags

- Public liquidity before authority revocation or governance setup.
- LP custody plan is "we will decide later."
- Transfer hook, fee, or freeze behavior is not disclosed to users.
- No plan for wallets that cannot display or transfer Token-2022 assets.

## Primary Sources

- Solana Token Extensions: https://solana.com/docs/tokens/extensions
- SPL Token-2022 docs: https://www.solana-program.com/docs/token-2022
