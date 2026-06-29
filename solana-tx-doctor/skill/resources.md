# Resources

Authoritative references for diagnosing Solana transactions. When a fact isn't
covered by the other skill files, open these rather than guessing. If a deep
link has moved, start from the doc root and search the page/method name.

## Official Solana docs
- Solana Docs (root): https://solana.com/docs
- Transactions & Instructions: https://solana.com/docs/core/transactions
- Fees & prioritization: https://solana.com/docs/core/fees
- Guide — Retrying transactions: https://solana.com/developers/guides/advanced/retry
- Guide — Optimizing compute usage: https://solana.com/developers/guides/advanced/how-to-optimize-compute
- Guide — Add priority fees: https://solana.com/developers/guides/advanced/how-to-use-priority-fees
- Durable nonces: https://solana.com/developers/guides/advanced/introduction-to-durable-nonces

## RPC API reference
Root: https://solana.com/docs/rpc — key methods (open `/docs/rpc/http/<method>`):
- `simulateTransaction` — dry-run, returns `err`, `logs`, `unitsConsumed`, `returnData`
- `getTransaction` — landed tx; pass `maxSupportedTransactionVersion: 0`
- `getSignatureStatuses` — poll confirmation / inspect `err`
- `getLatestBlockhash` — `blockhash` + `lastValidBlockHeight`
- `getRecentPrioritizationFees` — recent µlamports/CU samples
- `getFeeForMessage`, `getMinimumBalanceForRentExemption`

## Error references
- Anchor error codes (source of truth): https://github.com/coral-xyz/anchor/blob/master/lang/src/error.rs
- Anchor docs: https://www.anchor-lang.com/docs
- SPL Token program errors (source): https://github.com/solana-program/token/blob/main/program/src/error.rs
- SPL Token docs: https://spl.solana.com/token
- Rust `solana_program` `InstructionError` / `TransactionError` (docs.rs): https://docs.rs/solana-program  → search `InstructionError`, `TransactionError`

## Explorers (paste a signature to read logs + error)
- Solana Explorer: https://explorer.solana.com  *(append `?cluster=devnet` / `testnet` for non-mainnet)*
- Solscan: https://solscan.io
- SolanaFM: https://solana.fm

## Priority-fee / RPC providers
- Helius — `getPriorityFeeEstimate`: https://docs.helius.dev  (search "Priority Fee API")
- Triton One: https://triton.one
- Jito (bundles & tips): https://docs.jito.wtf

## Client libraries
- `@solana/web3.js` (v1): https://solana-labs.github.io/solana-web3.js/
- `@solana/kit` (modern, formerly web3.js v2): https://github.com/anza-xyz/kit
- Solana CLI reference: https://solana.com/docs/intro/installation  → `solana confirm -v <sig>`, `solana logs`
