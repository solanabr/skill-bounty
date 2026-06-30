# kit-v2 — @solana/kit (web3.js v2) variants

These mirror the v1 (`@solana/spl-token`) examples one folder up, written with
the current `@solana/kit` + `@solana-program/token-2022` codama client. Both sets
are provided: v1 for the broadest ecosystem compatibility, v2 for new projects.

| v1 (`@solana/spl-token`) | v2 (`@solana/kit` + `@solana-program/token-2022`) |
|---|---|
| `../create-mint-with-metadata.ts` | `create-mint-with-metadata-kit.ts` |
| `../transfer-fee.ts` | `transfer-fee-kit.ts` |

## Key API differences

- **Instruction builders are codama-generated**: `getInitializeMintInstruction`, `getInitializeTransferFeeConfigInstruction`, `getInitializeMetadataPointerInstruction`, `getInitializeTokenMetadataInstruction`, etc. — each takes a single typed input object.
- **`TOKEN_2022_PROGRAM_ADDRESS`** is a branded `Address` string (not a `PublicKey`).
- **Account sizing**: `getMintSize([extension('TransferFeeConfig', {...})])`. Build extension data with the `extension(kind, data)` helper. For variable-length `TokenMetadata`, compute the extra bytes yourself (see `metadataLength()` in the metadata example) and pre-fund rent for `mintSize + metadataLen`.
- **Create the raw mint account** with `getCreateAccountInstruction` from `@solana-program/system` (owner = `TOKEN_2022_PROGRAM_ADDRESS`).
- **ATAs**: `findAssociatedTokenPda({ owner, tokenProgram, mint })` to derive, `getCreateAssociatedTokenIdempotentInstructionAsync({ payer, owner, mint, tokenProgram })` to create. Always pass `tokenProgram: TOKEN_2022_PROGRAM_ADDRESS`.
- **Metadata field enum**: `tokenMetadataField('Key', ['category'])` for custom fields.
- **Amounts are `bigint`**.

All files typecheck under strict TypeScript: `npm run typecheck`.
