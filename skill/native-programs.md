# Native Solana Programs

Native Rust programs do not provide Anchor's account constraint messages, so
diagnosis depends on logs, account unpacking, and explicit error mapping.

## Evidence To Collect

- Program logs before `Program failed`.
- Custom error enum and `From` conversions.
- Instruction enum or Borsh/Bincode deserializer.
- Account unpacking code.
- Account owner checks.
- Rent and data length checks.
- CPI account metas.

## Common Native Failures

### InvalidInstructionData

Likely causes:

- Client serializes with a different enum layout.
- Borsh vs bincode mismatch.
- Instruction discriminator changed.

Fix:

- Share an instruction encoder package or add golden serialization tests.

### InvalidAccountData

Likely causes:

- Wrong account passed.
- Account data length changed.
- Missing version byte/migration.

Fix:

- Add explicit account type/version validation and clearer logs.
- Update migration or client derivation.

### MissingRequiredSignature

Likely causes:

- Required signer not included.
- PDA CPI needs `invoke_signed`.

Fix:

- Check account meta signer flags and signer seeds.

## Native Debugging Improvements

When patching native programs, add logs that help future triage without exposing
sensitive information:

```rust
msg!("expected owner: {}", expected_owner);
msg!("actual owner: {}", account.owner);
msg!("expected data len: {}", EXPECTED_LEN);
msg!("actual data len: {}", account.data_len());
```

Keep logs concise; excessive logs consume compute units.
