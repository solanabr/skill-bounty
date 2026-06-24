# Token Accounts

Token failures often look like generic custom errors. Distinguish SPL Token,
Token-2022, ATA derivation, mint, owner, delegate, and decimals issues.

## Evidence To Collect

- Token program ID used by the instruction.
- Mint address and mint owner.
- Source/destination token account addresses.
- Token account owner fields.
- Authority signer or delegate.
- ATA derivation inputs: wallet, mint, token program.
- Decimals used by client amount conversion.

## Common Failures

### Owner Does Not Match

Likely causes:

- Passing a token account owned by a different wallet.
- Using the wallet public key where token account authority is a PDA.
- CPI authority is a PDA but signer seeds are missing or wrong.

Fix:

- Pass the actual token account authority.
- Use `with_signer` / signer seeds for PDA authorities.
- Re-derive ATA with the correct owner.

### InvalidAccountData / AccountNotInitialized

Likely causes:

- ATA does not exist.
- Account belongs to a different token program.
- Passing a mint where a token account is expected.

Fix:

- Create idempotent ATA before transfer/swap.
- Use Token-2022 ATA derivation when mint belongs to Token-2022.
- Validate account type before building the transaction.

### Mint Mismatch

Likely causes:

- Source/destination ATA is for the wrong mint.
- Client caches a token account from a previous selected token.

Fix:

- Query token account by `(owner, mint, tokenProgram)`.
- Clear cached ATA when selected mint changes.

### Amount / Decimals Problems

Likely causes:

- UI amount converted with hardcoded 9 decimals.
- Token has 6 or 0 decimals.
- Integer overflow or floating-point precision loss.

Fix:

- Fetch mint decimals.
- Convert with decimal-safe integer arithmetic.
- Test small, max, and fractional amounts.

## ATA Derivation Pattern

```ts
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";

const ata = getAssociatedTokenAddressSync(
  mint,
  owner,
  true,
  TOKEN_PROGRAM_ID
);
```

For Token-2022, pass `TOKEN_2022_PROGRAM_ID` consistently to derivation and CPI.
