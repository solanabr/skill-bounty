# Example: Anchor ConstraintSeeds

## Input

```text
Program log: AnchorError caused by account: vault.
Error Code: ConstraintSeeds. Error Number: 2006.
Left:
7p5...
Right:
9xA...
```

Program:

```rust
#[account(
    mut,
    seeds = [b"vault", mint.key().as_ref()],
    bump
)]
pub vault: Account<'info, Vault>,
```

Client:

```ts
const [vault] = PublicKey.findProgramAddressSync(
  [Buffer.from("vault"), user.publicKey.toBuffer()],
  program.programId
);
```

## Diagnosis

The client derives `vault` with the user public key, but the program validates
it with the mint public key. Anchor correctly rejects the account.

## Fix

```ts
const [vault] = PublicKey.findProgramAddressSync(
  [Buffer.from("vault"), mint.toBuffer()],
  program.programId
);
```

## Verification

Add a test that derives the PDA from the mint and asserts the instruction
succeeds. Add a negative test for the old user-derived PDA if useful.
