# Resources

Curated, current-to-2026 references for RWA tokenization and distribution on Solana.

## Token-2022 / Token Extensions
- Token Extensions overview — https://solana.com/docs/tokens/extensions
- Transfer Hook guide — https://solana.com/developers/guides/token-extensions/transfer-hook
- Transfer Hook interface (program) — https://github.com/solana-program/transfer-hook
- Token-2022 program (Rust/JS) — https://github.com/solana-program/token-2022
- `@solana/spl-token` (JS client) — https://www.npmjs.com/package/@solana/spl-token
- `@solana/spl-token-metadata` — https://www.npmjs.com/package/@solana/spl-token-metadata
- Token-2022 RWA primer (QuillAudits) — https://www.quillaudits.com/research/rwa-development/non-evm-standards/solana-token-2022
- Token Extensions utility guide (Chainstack) — https://chainstack.com/solana-token-2022-utility-extensions/

## Distribution
- Jito merkle distributor (program + CLI; `mERKcfxMC5SqJn4Ld4BUris3WKZZ1ojjWJ3A3J5CKxv`) — https://github.com/jito-foundation/distributor
- Streamflow (vesting / airdrops / claim portals) — https://streamflow.finance/
- TokenTable merkle distributor docs — https://docs.tokentable.xyz/for-developers/airdrop/solana/merkle-distributor
- SPL Memo (receipts) — https://spl.solana.com/memo
- `@noble/hashes` (keccak/sha256 for trees) — https://github.com/paulmillr/noble-hashes

## Treasury / Multisig
- Squads multisig — https://squads.so/ · docs https://docs.squads.so/
- PDAs — https://solana.com/docs/core/pda
- Associated Token Account program — https://spl.solana.com/associated-token-account

## RPC / Indexing (snapshots)
- `getProgramAccounts` — https://solana.com/docs/rpc/http/getprogramaccounts
- Helius DAS API (`getTokenAccounts` by mint) — https://www.helius.dev/docs/das-api
- Triton One (paginating gPA / archival) — https://triton.one/

## Testing value flows
- Surfpool (mainnet fork testing) — https://github.com/txtx/surfpool
- LiteSVM — https://github.com/LiteSVM/litesvm
- See `solana-dev → testing.md` for the full harness set.

## Legal / Compliance (engineering bridge — not legal advice)
- SEC Reg D — https://www.sec.gov/resources-small-businesses/exempt-offerings/regulation-d-rules-504-506
- SEC Reg S — https://www.sec.gov/about/divisions-offices/division-corporation-finance/regulation-s
- OFAC SDN list — https://sanctionslist.ofac.treas.gov/
- Token Extensions legal implications (BCAS) — https://blog.bcas.io/solana-token-extensions-and-its-legal-implications

## Ecosystem context (institutional RWA on Solana)
- Solana Token Extensions solutions page — https://solana.com/solutions/token-extensions
- RWA.xyz (tokenized-asset data) — https://www.rwa.xyz/
