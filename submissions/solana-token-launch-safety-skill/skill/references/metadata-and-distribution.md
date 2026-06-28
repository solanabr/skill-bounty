# Metadata And Distribution

Use this when reviewing token metadata, supply, airdrops, vesting, and recipient account setup.

## Metadata Review

- Verify name, symbol, URI, image, decimals, and external links before minting.
- Prefer immutable metadata when the brand surface should not change after launch.
- If metadata remains mutable, document the update authority, governance, and emergency use cases.
- Check that token-list, explorer, wallet, and DEX previews resolve the same metadata.
- Keep image and JSON assets on durable storage, not a temporary private URL.

## Supply And Allocation

- Define fixed or inflationary supply before public launch.
- Reconcile total supply against allocation buckets.
- For vesting or lockups, document contract address, unlock schedule, and admin powers.
- For airdrops, validate recipient lists, duplicate handling, and associated token account behavior.

## Associated Token Accounts

- Use associated token accounts for standard wallet UX.
- For Token-2022, confirm the target tooling supports the chosen token program and extensions.
- Dry-run large distributions before sending mainnet transactions.

## Distribution Red Flags

- Decimals changed late in the launch process.
- Metadata URI points to a mutable or private asset.
- Airdrop list lacks deduplication and test distribution.
- Vesting or lock contract has unreviewed admin escape hatches.
- Allocation math does not sum to total supply.

## Primary Sources

- Associated Token Account docs: https://spl.solana.com/associated-token-account
- SPL Token docs: https://spl.solana.com/token
- Metaplex Token Metadata docs: https://developers.metaplex.com/token-metadata
