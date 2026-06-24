# Anchor Errors

Anchor failures are usually diagnosable if you combine logs, IDL, account
constraints, and the client account map.

## Error Mapping

Anchor custom errors often appear as:

```text
custom program error: 0x1770
```

or:

```text
Program log: AnchorError occurred. Error Code: ConstraintSeeds. Error Number: 2006.
```

Map them in this order:

1. Named `Error Code` in logs.
2. IDL `errors` array.
3. Source `#[error_code]` enum.
4. Anchor built-in error table if the number is in the built-in range.

Do not treat the hex code alone as sufficient evidence.

## High-Frequency Anchor Root Causes

### ConstraintSeeds

Likely causes:

- Client derives PDA with a different seed literal.
- Seed order differs.
- Seed uses wrong authority/mint/program ID.
- Bump is from stale client state.
- Program ID changed but frontend constants did not.

Checks:

- Compare `#[account(seeds = [...], bump)]` to client `findProgramAddressSync`.
- Verify all dynamic seed values from logs/test fixture.
- Recompute the PDA in a focused test.

Minimal fix:

- Update the client PDA derivation or program constraint so both use one shared
  source of truth.

### ConstraintSigner

Likely causes:

- Account is passed but not included as signer.
- PDA authority needs `invoke_signed`.
- Wallet adapter signs a different transaction than the one submitted.

Checks:

- Inspect account meta `isSigner`.
- Inspect transaction signatures.
- For CPI, verify signer seeds passed to `new_with_signer`.

### ConstraintOwner

Likely causes:

- Wrong program ID.
- Account exists at expected address but was created by another program.
- Token account uses Token-2022 but code expects SPL Token, or the reverse.

### AccountDiscriminatorMismatch

Likely causes:

- Wrong account address.
- Account not initialized by this Anchor type.
- Program upgraded but account layout/source assumptions differ.

### AccountNotInitialized

Likely causes:

- Missing initialization instruction.
- ATA not created.
- Client derived the right shape of address but for the wrong mint/owner.

## Patch Pattern

Use this patch flow:

1. Add a failing test with the exact wrong account/client derivation.
2. Fix derivation, account meta, signer, or initialization order.
3. Add a positive assertion proving the correct address/authority.
4. Run targeted Anchor tests.

## Response Template

```markdown
Root cause:
The client derives `vault` with `[b"vault", user]`, but the program expects
`[b"vault", mint]`, so Anchor rejects the account with `ConstraintSeeds`.

Fix:
Change the client derivation to use the mint public key and add a test that
asserts the derived PDA equals the account accepted by the instruction.

Verification:
`anchor test -- --grep "initializes vault"`
```
