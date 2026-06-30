# kit-v2 — @solana/kit (web3.js v2) variants

These mirror the v1 (`@solana/web3.js`) examples one folder up, written with the
current `@solana/kit` API. Both sets are provided: v1 for the broadest ecosystem
compatibility, v2 for new projects on the modern, tree-shakeable SDK.

| v1 (`@solana/web3.js`) | v2 (`@solana/kit`) |
|---|---|
| `../priority-fees-web3js.ts` | `priority-fees-kit.ts` |
| `../jito-bundle.ts` | `jito-bundle-kit.ts` |

## Key API differences

- **No `Connection`** — `createSolanaRpc(url)` + `createSolanaRpcSubscriptions(wsUrl)`; calls are `rpc.method(...).send()`.
- **Transactions are built with `pipe()`** of immutable message transforms (`createTransactionMessage` → `setTransactionMessageFeePayerSigner` → `setTransactionMessageLifetimeUsingBlockhash` → `appendTransactionMessageInstruction(s)`).
- **Signers sign themselves** — `signTransactionMessageWithSigners(message)` collects every `TransactionSigner` referenced in the message (fee payer + instruction signers).
- **Compute budget** instructions come from `@solana-program/compute-budget` (`getSetComputeUnitLimitInstruction`, `getSetComputeUnitPriceInstruction`).
- **CU estimation** via `getComputeUnitEstimateForTransactionMessageFactory({ rpc })`.
- **Send + confirm** via `sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })` (uses websocket confirmation).
- **System transfer** is `getTransferSolInstruction` from `@solana-program/system`.
- **Base64 wire encoding** for Jito: `getBase64EncodedWireTransaction(signedTx)`.

All files typecheck under strict TypeScript: `npm run typecheck`.
