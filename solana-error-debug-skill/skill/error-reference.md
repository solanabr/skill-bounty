# Solana Error Reference

Complete taxonomy of Solana transaction and program errors. Read this first when the user encounters any error code or transaction failure.

---

## How to Read an Error From RPC

A Solana transaction response has `meta.err`. Three shapes appear:

```
# Transaction succeeded
null

# Transaction-level failure (before any instruction runs)
"BlockhashNotFound"

# Instruction-level failure
{"InstructionError": [<ix_index>, <details>]}
```

`ix_index` = which instruction in the transaction failed (0 is almost always `ComputeBudget`). `<details>` is one of:

| Shape | Meaning |
|-------|---------|
| `{"Custom": N}` | Program-defined error code `N` (includes Anchor errors 2000–3999) |
| `"BuiltinName"` | Solana runtime built-in error |


### CPI Error Propagation

When the failing instruction is a CPI, the error from the inner program wraps in the outer program's error:

```
InstructionError: [0, {"Custom": 6001}]         ← your program (the CPI caller)
  InstructionError: [0, {"Custom": 0}]           ← inner program (the CPI callee)
```

Always check `meta.innerInstructions` to find the deepest CPI that produced the error. The innermost `Custom(N)` is the root cause.

---

## Error Code Taxonomy

All error ranges below share the same RPC envelope: `meta.err.InstructionError[N, {"Custom": M}]`. Anchor errors (2000–3999) and native/Pinocchio custom errors both appear as `Custom(N)`. To distinguish them, check `meta.logMessages` for Anchor annotations (`"Program log: AnchorError ..."`). If present, the program uses Anchor and the ranges below apply. If absent, the program is native/Pinocchio and all `Custom(N)` values are program-defined.

| Range | Category | Appears in RPC as |
|-------|----------|-------------------|
| 0–1999 | Native/Pinocchio program-defined | `{"Custom": N}` — your program's error enum |
| 2000–2999 | Anchor constraint errors | `{"Custom": N}` — `#[derive(Accounts)]` failures |
| 3000–3999 | Anchor account errors | `{"Custom": N}` — deserialization failures |
| 6000+ | Anchor `#[error_code]` user errors | `{"Custom": N}` — variant at index `N - 6000` |

---

## Anchor Constraint Errors (2000–2999)

Triggered by `#[derive(Accounts)]` constraint validation — the most common errors developers hit.

| Code | Name | Triggers when | Fix |
|------|------|---------------|-----|
| 2000 | ConstraintMut | Instruction writes to an account not marked `#[account(mut)]` | Add `mut` to the constraint |
| 2001 | ConstraintHasOne | `has_one = authority` relation is violated (stored pubkey != passed account) | Check the account relation in your `#[derive(Accounts)]` struct |
| 2002 | ConstraintSigner | Account marked `#[account(signer)]` did not sign the transaction | Add the keypair to the transaction signers list |
| 2003 | ConstraintRaw | Custom `constraint = <expression>` evaluated to false | Check the expression in your accounts struct |
| 2006 | ConstraintSeeds | PDA seeds in the client don't match the program's `seeds = [...]` constraint | Mirror program seeds exactly — same order, same byte encoding (`Buffer.from()` vs `TextEncoder`) |
| 2011 | ConstraintOwner | Account owner doesn't match the expected program ID | Likely SPL Token vs Token-2022 mismatch — check which token program the mint uses |
| 2012 | ConstraintRentExempt | Account balance is below the rent-exempt minimum | Fund with `getMinimumBalanceForRentExemption(dataSize)` at creation |
| 2019 | ConstraintTokenMint | Token account's mint doesn't match the expected mint | Check you're passing the correct token account for the mint |

### How to debug a constraint error

The log messages tell you exactly which account failed:

```
Program log: AnchorError caused by account: vault. Error Code: ConstraintSeeds. Error Number: 2006.
Program log: Left: <seeds_bytes>
Program log: Right: <expected_seeds_bytes>
```

Read the `#[derive(Accounts)]` struct for the handler, line up accounts in order, and check each constraint on the named field.

---

## Anchor Account Errors (3000–3999)

Triggered by account deserialization and validation.

| Code | Name | Triggers when | Fix |
|------|------|---------------|-----|
| 3007 | AccountDiscriminatorMismatch | Account data's first 8 bytes don't match `sha256("account:<TypeName>")[0..8]` | Wrong account type passed for that parameter |
| 3012 | AccountNotInitialized | Account data is all zeros — never been initialized | Run the initialize instruction first; don't use `init_if_needed` (reinit-attack risk) |

---

## Anchor User Custom Errors (6000+)

Your program's `#[error_code]` enum. Each variant is numbered from 0:

```rust
#[error_code]
pub enum ErrorCode {
    #[msg("Arithmetic overflow occurred")]     // Custom(6000)  → index 0
    Overflow,
    #[msg("Insufficient funds")]               // Custom(6001)  → index 1
    InsufficientFunds,
    #[msg("Unauthorized")]                      // Custom(6002)  → index 2
    Unauthorized,
}
```

**Formula**: `Custom(N)` corresponds to `#[error_code]` variant at index `N - 6000`.

**To find the error in code**:

```bash
grep -rn "#\[error_code\]" programs/ | head -5
# Read the enum, count variants from 0, match N - 6000
```

**Fast path**: Anchor logs often include the variant name and source location directly:

```
Program log: AnchorError thrown in programs/myapp/src/instructions/deposit.rs:42.
  Error Code: InsufficientFunds. Error Number: 6001. Error Message: "Insufficient funds".
```

When present, this skips all code arithmetic — the file:line pointer is in the log.

---

## Built-in Solana Program Errors

Errors from the runtime and native programs (System, Token, BPF Loader).

### Instruction-Level Errors

These appear as string variants inside `InstructionError[N, "VariantName"]`.

| Error | Meaning | Fix |
|-------|---------|-----|
| `MissingRequiredSignature` | A required signer didn't sign | Add the missing keypair as a signer |
| `InvalidAccountData` | Account data format is wrong (wrong program, uninitialized) | Check the account was created and is owned by the right program |
| `AccountDataTooSmall` | Account has too few bytes for deserialization | `DISCRIMINATOR.len() + INIT_SPACE` — use `#[derive(InitSpace)]` |
| `InsufficientFunds` | Account has too few lamports for the transfer | Check the source has enough SOL |
| `IncorrectProgramId` | Account not owned by the expected program | Likely SPL Token vs Token-2022 mismatch |
| `InvalidInstructionData` | Instruction data doesn't match any handler | Update the client IDL: `anchor build`, re-copy `target/idl/*.json` |
| `ComputationalBudgetExceeded` | Instruction used more than 200k CU | Simulate, read `unitsConsumed`, add 20% buffer via `setComputeUnitLimit` |
| `CallDepthExceeded` | CPI chain > 4 levels deep | Flatten the call graph |

### Transaction-Level Errors

Errors on `sendAndConfirmTransaction` before any instruction runs.

| Error | Cause | Fix |
|-------|-------|-----|
| `BlockhashNotFound` | Blockhash fetched too long before sending | Fetch `getLatestBlockhash()` right before signing; retry against `lastValidBlockHeight` |
| `TransactionExpiredBlockheightExceeded` | Transaction sat too long (block advanced past `lastValidBlockHeight`) | Same fix — fresh blockhash + retry |
| `TransactionTooLarge` | Serialized tx exceeds 1232 bytes | Use Versioned Transactions with Address Lookup Tables, or split into multiple tx |
| `InsufficientFundsForRent` | New account not funded to rent-exempt minimum | `getMinimumBalanceForRentExemption(dataSize)` → fund before creating |
| `AccountInUse` | A writable account is already in use by another tx | Retry — the other tx will clear |
| `AlreadyProcessed` | Same signature already submitted | Sign with a fresh blockhash or a different key |

---

## Error Source Mapping Workflow

```
meta.err
  │
  ├─ null → transaction succeeded
  │
  ├─ "string" → transaction-level error
  │    │
  │    ├─ "InsufficientFundsForRent"
  │    ├─ "BlockhashNotFound"
  │    └─ "AccountInUse"
  │
  └─ {"InstructionError": [ix, details]}
       │
       ├─ details = {"Custom": N}
       │    │
       │    ├─ Check meta.logMessages for "AnchorError" →
       │    │    if present: use Anchor ranges below
       │    │    if absent: native/Pinocchio custom error
       │    │
       │    ├─ (Anchor) 2000 ≤ N < 3000 → constraint error (table above)
       │    ├─ (Anchor) 3000 ≤ N < 4000 → account error (table above)
       │    ├─ (Anchor) N ≥ 6000 → user error: variant[N - 6000]
       │    └─ (native) all N → program-defined error
       │
       ├─ details = "string" → built-in program error (table above)
```

---

## Common Pitfalls (Top 10)

These account for ~90% of user-reported failures:

| # | Symptom | Root cause | Fix |
|---|---------|------------|-----|
| 1 | `ConstraintSeeds` (2006) | PDA seeds in client don't match the program | Mirror seeds exactly in `findProgramAddressSync` — same order, same byte encoding |
| 2 | `ConstraintSigner` (2002) | Required signer not in tx signers list | Add keypair via `.signers([...])` |
| 3 | `BlockhashNotFound` / `TransactionExpired` | Blockhash older than ~60s | Fetch fresh `getLatestBlockhash()` right before sending |
| 4 | `AccountNotInitialized` (3012) | Account never created, or init tx not confirmed | Initialize first; don't use `init_if_needed` |
| 5 | `DeclaredProgramIdMismatch` | `declare_id!` doesn't match deployed program | `anchor keys sync && anchor build`, redeploy |
| 6 | Token transfer fails / wrong mint | Recipient has no associated token account for that mint | `getOrCreateAssociatedTokenAccount` before transfer |
| 7 | `ComputationalBudgetExceeded` | Instruction exceeds 200k CU default | Simulate, use `unitsConsumed * 1.2` for `setComputeUnitLimit` |
| 8 | `InsufficientFundsForRent` | Account balance below rent-exempt minimum | Fund with `getMinimumBalanceForRentExemption(dataSize)` |
| 9 | `AccountDataTooSmall` | `space` too small for account struct | Use `#[derive(InitSpace)]` — `DISCRIMINATOR.len() + INIT_SPACE` |
| 10 | `AccountOwnedByWrongProgram` on token ops | SPL Token vs Token-2022 mismatch | Check mint's owner; pass matching `token_program` everywhere |

---

## Key Commands

```bash
# Follow program logs in real-time (replace with your program ID)
solana logs <PROGRAM_ID> --url devnet

# Fetch transaction details (Solana 2.0+)
solana transaction <SIGNATURE> --url devnet

# Simulate a locally-built transaction (prints CU usage + logs)
# Use in TypeScript: connection.simulateTransaction(tx, [signer.pubkey])
```

```typescript
// TypeScript (web3.js v1): extract error from a failed transaction
import { SendTransactionError } from "@solana/web3.js";

try {
  const sig = await sendAndConfirmTransaction(connection, tx, [payer]);
} catch (e) {
  const txErr = e as SendTransactionError;
  // txErr.message contains the raw error string
  // e.g. "Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1770"
  console.error("Raw error:", txErr.message);
}
```

```typescript
// TypeScript (Anchor): decode via the provider's error handling
import { AnchorError } from "@anchor-lang/core";

try {
  await program.methods.deposit(amount).accounts(accounts).rpc();
} catch (e) {
  if (e instanceof AnchorError) {
    // e.error.errorCode — "ConstraintSeeds"
    // e.error.errorMessage — "A seeds constraint was violated"
    console.error(`${e.error.errorCode}: ${e.error.errorMessage}`);
  }
}
```