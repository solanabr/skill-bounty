---
name: token-2022
description: Build and manage SPL Token-2022 (Token Extensions) mints and accounts. Create mints with transfer fees, on-chain metadata (metadata pointer + token metadata), transfer hooks, confidential transfers, permanent delegate, non-transferable (soulbound), interest-bearing, and default account state. Use the TOKEN_2022_PROGRAM_ID, size accounts with getMintLen, initialize extensions in the correct order, and harvest/withdraw withheld transfer fees. Use when minting tokens with advanced features or integrating Token-2022 tokens.
---

# SPL Token-2022 (Token Extensions)

Token-2022 is a separate program from the original SPL Token program, with a **different program ID** (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`). It is a superset: it does everything the old token program does, plus optional **extensions** — transfer fees, on-chain metadata, transfer hooks, confidential transfers, soulbound tokens, and more.

This skill teaches an agent to create and operate Token-2022 mints correctly. The two mistakes that break almost every first attempt are: (1) forgetting to pass `TOKEN_2022_PROGRAM_ID` everywhere (so accounts/ATAs derive wrong), and (2) initializing extensions in the wrong order or undersizing the account.

## Overview

Each Token-2022 mint or token account can carry **extensions** — small typed records (TLV entries) appended to the account. Extensions split into two scopes:

- **Mint extensions** (set once, at mint creation): `TransferFeeConfig`, `MetadataPointer` + `TokenMetadata`, `TransferHook`, `ConfidentialTransferMint`, `InterestBearingConfig`, `NonTransferable`, `PermanentDelegate`, `DefaultAccountState`, `MintCloseAuthority`, `GroupPointer`/`GroupMemberPointer`.
- **Token-account extensions** (set at account creation): `ImmutableOwner` (default for ATAs), `MemoTransfer`, `CpiGuard`, `ConfidentialTransferAccount`.

The hard rule: **most mint extensions cannot be added after the mint is initialized.** You decide the full extension set up front, size the account for all of them, initialize each extension, *then* call `initializeMint`. `TokenMetadata` (variable length) is the exception and is written *after* `initializeMint`.

See `resources/extensions.md` for the full table, including which extensions are immutable and which combinations are incompatible.

## Instructions

### 1. Always pass the Token-2022 program ID

Import and thread `TOKEN_2022_PROGRAM_ID` through every call — `createMint`, `getAssociatedTokenAddressSync`, `createAssociatedTokenAccountInstruction`, `mintTo`, `transferChecked`, `getAccount`, etc. An ATA derived with the default token program ID points at a different address and will fail or create the wrong account.

### 2. Create a mint with extensions (the canonical order)

For fixed-size extensions (transfer fee, permanent delegate, etc.):

1. Compute space: `getMintLen([ExtensionType.X, ExtensionType.Y, ...])`.
2. Get rent: `getMinimumBalanceForRentExemption(space)`.
3. `SystemProgram.createAccount` for the mint (owner = `TOKEN_2022_PROGRAM_ID`, space = the computed len).
4. One `createInitialize<Extension>Instruction(...)` per extension — **before** the mint init.
5. `createInitializeMintInstruction(mint, decimals, mintAuthority, freezeAuthority, TOKEN_2022_PROGRAM_ID)` — **last**.
6. Sign with the payer **and** the new mint keypair; send.

See `examples/transfer-fee.ts`.

### 3. On-chain metadata (metadata pointer + token metadata)

The modern, Metaplex-free way to attach a name/symbol/URI directly to the mint. `TokenMetadata` is variable length, so the order differs:

1. Build the `TokenMetadata` object (`{ mint, name, symbol, uri, additionalMetadata }`).
2. `mintLen = getMintLen([ExtensionType.MetadataPointer])`.
3. `metadataLen = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length`.
4. Fund the account for `mintLen + metadataLen`, but **create the account with `space = mintLen` only** — the metadata init reallocs the account into the pre-paid lamports.
5. `createInitializeMetadataPointerInstruction(mint, authority, mint, TOKEN_2022_PROGRAM_ID)` — point the mint at *itself*.
6. `createInitializeMintInstruction(...)`.
7. `createInitializeInstruction(...)` from `@solana/spl-token-metadata` to write the metadata **into the mint**.
8. Optional: `createUpdateFieldInstruction(...)` per custom `additionalMetadata` field.

See `examples/create-mint-with-metadata.ts`.

### 4. Transfer fees: charge, then harvest

With `TransferFeeConfig`, every transfer withholds a fee **into the recipient's token account**. To collect it:

- Transfer with `transferCheckedWithFee` (you must pass the expected fee) or `transferChecked` (the program computes it).
- Periodically `harvestWithheldTokensToMint(...)` to sweep withheld fees from accounts into the mint, then `withdrawWithheldTokensFromMint(...)` to the withdraw authority.
- Fees can also be withdrawn directly from accounts via `withdrawWithheldTokensFromAccounts(...)`.

### 5. Read what extensions a mint/account has

Use `getMint(connection, mint, commitment, TOKEN_2022_PROGRAM_ID)` then `getTransferFeeConfig(mint)`, `getMetadataPointerState(mint)`, etc., or `getExtensionTypes(account.tlvData)`. Always branch on the program ID — never assume a token is from the original program.

### 6. Check ecosystem support before shipping

Not every wallet, DEX, or indexer supports every extension. Transfer hooks and confidential transfers in particular have limited support. For a token meant to trade widely, prefer broadly-supported extensions (metadata, transfer fee, interest-bearing) and test against your target wallet/DEX.

## Examples

In `examples/` (all typecheck under strict TS):

- `create-mint-with-metadata.ts` — mint with metadata pointer + on-chain token metadata, including a custom field.
- `transfer-fee.ts` — mint with a transfer fee, mint to an ATA, transfer with fee, then harvest + withdraw withheld fees.
- `read-extensions.ts` — detect a mint's program and enumerate its extensions.

**Both SDK generations are covered.** The files above use `@solana/spl-token` (v1, most widely compatible). `examples/kit-v2/` contains the same flows on the modern `@solana/kit` + `@solana-program/token-2022` codama client — `create-mint-with-metadata-kit.ts` and `transfer-fee-kit.ts` — with a README mapping the API differences. Prefer v1 for maximum compatibility, v2 for new projects.

## Guidelines

**DO**

- DO pass `TOKEN_2022_PROGRAM_ID` to every token instruction and ATA derivation.
- DO decide the full mint extension set before creation — most cannot be added later.
- DO size the account with `getMintLen([...all extensions])` (plus metadata length for `TokenMetadata`).
- DO sign mint-creation transactions with both the payer and the mint keypair.
- DO use `transferChecked` / `transferCheckedWithFee` (decimals-checked) rather than the legacy `transfer`.
- DO verify wallet/DEX/indexer support for any exotic extension (hooks, confidential) before mainnet.
- DO set authorities (`transferFeeConfigAuthority`, metadata `updateAuthority`, etc.) deliberately; pass `null` to make them immutable.

**DON'T**

- DON'T mix the original token program and Token-2022 in the same flow — they are different programs and addresses.
- DON'T undersize the account: writing an extension into too-small an account fails.
- DON'T expect to add `TransferFeeConfig`, `NonTransferable`, `PermanentDelegate`, etc. after `initializeMint` — set them first.
- DON'T combine incompatible extensions: `ConfidentialTransfer` + `TransferHook` (hooks need the amount; confidential hides it), or `NonTransferable` + `TransferFeeConfig` (a non-transferable token never transfers).
- DON'T treat `maximumFee` / amounts as whole tokens — they are **base units** (scaled by `decimals`).
- DON'T forget `ImmutableOwner` is already implied for Token-2022 ATAs.

## Common Errors

| Error / Symptom | Cause | Fix |
|---|---|---|
| `TokenInvalidAccountOwner` / wrong ATA | Derived/created with the default token program ID | Pass `TOKEN_2022_PROGRAM_ID` to `getAssociatedTokenAddressSync` and all instructions |
| `invalid account data for instruction` on extension init | Account too small, or extension initialized after `initializeMint` | Size with `getMintLen([...])`; init all fixed extensions before `initializeMint` |
| Metadata init fails / `account too small` | Created account with full size, or didn't pre-fund metadata bytes | Create with `space = mintLen` only; fund rent for `mintLen + metadataLen` |
| Transfer "loses" tokens | Transfer fee withheld in recipient account (working as intended) | Use `transferCheckedWithFee`; harvest + withdraw withheld fees |
| `Invalid instruction` building confidential + hook | Incompatible extension combination | Drop one; consult the compatibility notes in `resources/extensions.md` |
| Wallet shows token but can't send | Wallet doesn't support the extension (e.g. transfer hook) | Verify ecosystem support; choose broadly-supported extensions |
| Fee far smaller than expected | `maximumFee` set in base units, not whole tokens | Scale by `10 ** decimals` |

## References

- Solana Docs — Token Extensions overview: https://solana.com/docs/tokens/extensions
- Solana Docs — Metadata Pointer & Token Metadata: https://solana.com/docs/tokens/extensions/metadata
- Solana Docs — Transfer Fees: https://solana.com/docs/tokens/extensions/transfer-fees
- Solana Docs — Transfer Hook guide: https://solana.com/developers/guides/token-extensions/transfer-hook
- token-2022 program (extension list): https://github.com/solana-program/token-2022/blob/main/program/src/extension/mod.rs
- Neodyme — Token-2022 security footguns: https://neodyme.io/en/blog/token-2022/
- `@solana/spl-token` & `@solana/spl-token-metadata` (npm)
