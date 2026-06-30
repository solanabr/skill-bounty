# Token-2022 pitfalls & debugging

Ordered by how often they bite.

## 1. Wrong program ID → wrong addresses

The #1 bug. A Token-2022 ATA is derived using `TOKEN_2022_PROGRAM_ID`, not the legacy `TOKEN_PROGRAM_ID`. If you derive or create with the wrong program, you get a different address that either doesn't exist or belongs to the wrong program.

```ts
// CORRECT for Token-2022
const ata = getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID);
```

Thread the program ID through `getAssociatedTokenAddressSync`, `createAssociatedTokenAccountInstruction`, `mintTo`, `transferChecked`, `getAccount`, `getMint` — everything.

## 2. Extension init order

Fixed-size mint extensions (`TransferFeeConfig`, `PermanentDelegate`, `MetadataPointer`, etc.) must be initialized **after** `SystemProgram.createAccount` but **before** `createInitializeMintInstruction`. Reverse the order and you get `invalid account data for instruction`.

`TokenMetadata` is the exception: it is written **after** `initializeMint` because it's variable length.

## 3. Account sizing

- Fixed extensions: `space = getMintLen([...all extensions])`.
- Metadata: create the account with `space = getMintLen([MetadataPointer])` but **pre-fund** rent for `mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length`. The metadata init reallocs into those prepaid lamports. If you create the account already at full size, the realloc fails.

## 4. Base units vs whole tokens

`maximumFee`, mint amounts, and transfer amounts are all in **base units** (scaled by `10 ** decimals`). `maximumFee: 5000` on a 9-decimal mint is 0.000005 tokens, effectively nothing. Multiply whole tokens by `10 ** decimals`.

## 5. Transfer fees "disappear"

Fees aren't sent to you on transfer — they're **withheld in the recipient's token account**. Collect them in two steps:

1. `harvestWithheldTokensToMint(...)` — sweep withheld amounts from accounts into the mint.
2. `withdrawWithheldTokensFromMint(...)` — move them to your withdraw authority.

(Or `withdrawWithheldTokensFromAccounts(...)` to pull directly from specific accounts.)

## 6. Immutability

Most mint extensions **cannot be added after** `initializeMint`. There's no "add a transfer fee later." Decide the full set up front. Conversely, leaving an authority (`transferFeeConfigAuthority`, metadata `updateAuthority`) non-null keeps that aspect changeable — set it to `null` to lock it.

## 7. Extension incompatibilities

- `ConfidentialTransfer` + `TransferHook` → cannot coexist.
- `NonTransferable` + any transfer-time extension (fee/hook) → pointless.

Validate the combination before building the create transaction; see `resources/extensions.md`.

## 8. Ecosystem support

A mint can be perfectly valid and still not show/trade in a given wallet or DEX if that app doesn't support the extension (especially transfer hooks and confidential transfers). Test against your real targets before mainnet, and prefer widely-supported extensions for tokens meant to circulate.

## Quick recipe: create a mint with extensions

1. Pick the full extension set (they're mostly permanent).
2. `space = getMintLen([...])` (+ metadata bytes if using TokenMetadata).
3. `createAccount` (owner = `TOKEN_2022_PROGRAM_ID`).
4. One `createInitialize<Extension>Instruction` per fixed extension.
5. `createInitializeMintInstruction(...)`.
6. (If metadata) `createInitializeInstruction(...)` + `createUpdateFieldInstruction(...)`.
7. Sign with payer **and** mint keypair; send.
