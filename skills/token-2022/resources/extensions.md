# Token-2022 Extensions Reference

Program ID: `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`
Original SPL Token program ID (for comparison): `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`

## Mint extensions (set at mint creation, mostly immutable afterward)

| Extension | `ExtensionType` | What it does | Can add after init? |
|---|---|---|---|
| Transfer Fee | `TransferFeeConfig` | Withholds a % fee on every transfer, collected later | No |
| Metadata Pointer | `MetadataPointer` | Points to where canonical metadata lives (often the mint itself) | No |
| Token Metadata | (via `@solana/spl-token-metadata`) | On-chain name/symbol/uri + custom fields, stored in the mint | Fields updatable |
| Transfer Hook | `TransferHook` | Calls a custom program on every transfer (royalties, allow-lists) | No |
| Confidential Transfer | `ConfidentialTransferMint` | Encrypts transfer amounts | No |
| Interest-Bearing | `InterestBearingConfig` | UI amount accrues interest at a set rate | Rate updatable |
| Non-Transferable | `NonTransferable` | Soulbound — token can never be transferred | No |
| Permanent Delegate | `PermanentDelegate` | A mint-level authority that can transfer/burn ANY account | No |
| Default Account State | `DefaultAccountState` | New token accounts start frozen until thawed | State updatable |
| Mint Close Authority | `MintCloseAuthority` | Allows closing the mint to reclaim rent | No |
| Group / Member Pointer | `GroupPointer` / `GroupMemberPointer` | Token group membership (collections) | No |

## Token-account extensions (set at account creation)

| Extension | `ExtensionType` | What it does |
|---|---|---|
| Immutable Owner | `ImmutableOwner` | Owner cannot change. **Default for all Token-2022 ATAs.** |
| Memo Transfer | `MemoTransfer` | Requires an SPL memo on every incoming transfer |
| CPI Guard | `CpiGuard` | Blocks certain actions when invoked via CPI (anti-drain) |
| Confidential Transfer Account | `ConfidentialTransferAccount` | Per-account state for confidential transfers |

## Incompatible / pointless combinations

- `ConfidentialTransfer` + `TransferHook` — **incompatible**. Hooks read the transfer amount; confidential transfers hide it.
- `NonTransferable` + `TransferFeeConfig` — pointless; a non-transferable token never transfers.
- `NonTransferable` + `TransferHook` — pointless for the same reason.

## Sizing accounts

- `getMintLen([ExtensionType.A, ExtensionType.B, ...])` returns the byte size for fixed-size mint extensions.
- For variable-length `TokenMetadata`, add `TYPE_SIZE + LENGTH_SIZE + pack(metadata).length` to the rent calculation, but create the account with `space = getMintLen([MetadataPointer])` only — the metadata init reallocs into the prepaid lamports.

## Ecosystem support caveat

Wallets, DEXs, and indexers vary in extension support. Metadata, transfer fees, and interest-bearing are widely supported. Transfer hooks and confidential transfers have **limited** support — verify against your target wallet/DEX/indexer before mainnet.

## Security notes (see Neodyme writeup)

- `PermanentDelegate` and `DefaultAccountState(frozen)` give the issuer strong control — disclose these to users; integrators should detect and warn.
- A `TransferHook` can make transfers fail or run arbitrary logic — integrators must account for hook accounts and possible failure.
- Always re-derive ATAs with `TOKEN_2022_PROGRAM_ID`; mixing programs is a common bug and a phishing vector.
