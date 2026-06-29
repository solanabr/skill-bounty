# Decoding Solana Transaction Errors

Turn a raw failure into a human cause. Work top-down through the error's
**layer**, then look up the **code**.

## The three error layers

A failed Solana transaction surfaces an error at one of three layers. Identify
the layer first — it tells you which lookup table applies.

1. **TransactionError** — the whole tx was rejected by the runtime *before or
   around* execution (bad blockhash, fee payer can't pay, account missing). No
   program ran, or the failure is account/fee-level.
2. **InstructionError** — a specific instruction failed. Always reported as
   `InstructionError(i, <variant>)` where `i` is the **0-based index** of the
   failing instruction in the message.
3. **Program error (`Custom(n)`)** — the program itself returned an error. This
   is the `InstructionError(i, Custom(n))` case and is what `custom program
   error: 0x...` in the logs refers to. `n` is the program's own error enum
   value.

Typical RPC shape (`sendTransaction` / `simulateTransaction`):

```jsonc
"err": { "InstructionError": [ 2, { "Custom": 6001 } ] }
//                              ^idx              ^program-specific code
```

## 1. `custom program error: 0x...` — hex ↔ decimal

`Custom(n)` is **the program's own error enum index**, not a Solana-defined
meaning. Logs print it in hex; the structured `err` field prints it in decimal.

```
Program log: AnchorError ... Error Number: 6001
Program <id> failed: custom program error: 0x1771
```

`0x1771` = `6001`. Convert both ways:

```ts
parseInt("0x1771", 16);        // 6001
(6001).toString(16);           // "1771"  (prefix with 0x)
```

```bash
printf '%d\n' 0x1771   # 6001
printf '0x%x\n' 6001   # 0x1771
```

The same number means **different things in different programs** — `0x1` is
`InsufficientFunds` in SPL Token but a user error in some Anchor program. You
**must** know which program threw it (see §6). Decoding rule of thumb:

- `0x0`–`0x13` (0–19): likely **SPL Token** if the failing program is Tokenkeg…
- `100`/`1000`/`2000`/`3000`/`4100`/`5000` ranges: **Anchor framework** errors.
- `>= 6000` (`0x1770`): **Anchor user-defined** error → read that program's IDL.

## 2. Solana runtime errors

### TransactionError (tx-level — usually no program logic ran)

| Variant | Meaning / first check |
|---|---|
| `AccountNotFound` | Tried to debit an account with no on-chain record. Fee payer / signer doesn't exist or is empty. |
| `ProgramAccountNotFound` | The program id in an instruction isn't deployed on this cluster. |
| `InsufficientFundsForFee` | Fee payer can't cover the base + priority fee. |
| `InsufficientFundsForRent { account_index }` | After execution an account would drop below rent-exempt minimum. Fund it or don't drain it. |
| `BlockhashNotFound` | Recent blockhash expired or never valid (wrong cluster). Re-fetch a fresh blockhash. → `landing-transactions.md` |
| `AlreadyProcessed` | This exact signature already landed. Not an error — it succeeded once. |
| `AccountInUse` / `AccountLoadedTwice` | Account write-locked by another tx, or listed twice as writable. |
| `SignatureFailure` / `InvalidAccountForFee` | Bad signature, or fee payer is not a valid system-owned account. |
| `TooManyAccountLocks` / `WouldExceedMaxBlockCostLimit` | Tx too large / block full — usually congestion. |

> Note: `InsufficientFundsForRent`, `AccountNotFound`, `BlockhashNotFound`, and
> `AlreadyProcessed` are **TransactionError** variants, not InstructionError.

### InstructionError (instruction-level — `InstructionError(i, …)`)

| Variant | Meaning / first check |
|---|---|
| `Custom(u32)` | Program returned its own error code. Decode per §3/§4 for the throwing program. |
| `InvalidArgument` | Args passed to the program were invalid. |
| `InvalidInstructionData` | Instruction data bytes couldn't be parsed (wrong discriminator/layout). |
| `InvalidAccountData` | An account's data was the wrong shape/owner for this op. |
| `AccountDataTooSmall` | Account buffer too small for the write. |
| `InsufficientFunds` | An account's lamport balance was too small to complete the instruction. |
| `IncorrectProgramId` | An account isn't owned by / isn't the expected program. |
| `MissingRequiredSignature` | A required signer didn't sign. Check `isSigner` flags & that all keypairs signed. |
| `AccountAlreadyInitialized` | Init sent to an already-initialized account ("account already in use"). |
| `UninitializedAccount` | Operated on an account that was never initialized. |
| `NotEnoughAccountKeys` | Instruction expected more accounts than were provided (wrong account list order/length). |
| `ExecutableAccountNotRentExempt` | Executable (program) account isn't rent exempt. |
| `ProgramFailedToComplete` | Program panicked / aborted (Rust `panic!`, unwrap on None, OOM). Read the logs for the panic line. |
| `ComputationalBudgetExceeded` | Ran out of compute units. Raise the CU limit. → `landing-transactions.md` |
| `InvalidAccountOwner` | Account owned by an unexpected program. |
| `AccountBorrowFailed` | Tried to borrow account data already borrowed (reentrancy / double `borrow_mut`). |
| `PrivilegeEscalation` | CPI tried to use a signer/writable privilege the caller didn't have. |
| `MaxSeedLengthExceeded` | A PDA seed was too long (>32 bytes per seed). |
| `MaxAccountsDataAllocationsExceeded` / `MaxInstructionTraceLengthExceeded` | Tx allocated too much account data / too-deep CPI nesting. |
| `ProgramFailedToCompile` | Program (BPF) failed to load. |

The structured form names the variant directly (e.g.
`{"InstructionError":[0,"MissingRequiredSignature"]}`), so these usually need no
numeric decoding — only `Custom(n)` does.

## 3. Anchor error codes

Anchor reserves fixed ranges for framework errors; **user errors start at 6000
(`0x1770`)**. Logs print the name when it's a framework error
(`AnchorError caused by account: …`).

| Range | Category | Example codes |
|---|---|---|
| 100–103 | Instruction (discriminator/serde) | 102 `InstructionDidNotDeserialize` |
| 1000–1002 | IDL instruction | 1000 `IdlInstructionStub` |
| 1500 | Event CPI | 1500 `EventInstructionStub` |
| 2000–2039 | **Constraint** violations (`#[account(...)]`) | 2001 `ConstraintHasOne`, 2006 `ConstraintSeeds` |
| 2500–2506 | `require!` comparison macros | 2501 `RequireEqViolated` |
| 3000–3017 | **Account** validation | 3012 `AccountNotInitialized` |
| 4100–4102 | Misc | 4100 `DeclaredProgramIdMismatch` |
| 5000 | Deprecated API | 5000 `Deprecated` |
| **6000+** | **User-defined `#[error_code]`** | first custom error = 6000 (`0x1770`) |

### Most common Anchor framework codes

| Code | Hex | Name | Meaning / first check |
|---|---|---|---|
| 100 | 0x64 | `InstructionMissing` | No instruction discriminator provided. |
| 102 | 0x66 | `InstructionDidNotDeserialize` | Instruction args didn't match the IDL layout. |
| 2000 | 0x7D0 | `ConstraintMut` | Account expected `mut` but wasn't marked writable. |
| 2001 | 0x7D1 | `ConstraintHasOne` | A `has_one` field didn't match the referenced account. |
| 2002 | 0x7D2 | `ConstraintSigner` | Account expected to sign didn't. |
| 2003 | 0x7D3 | `ConstraintRaw` | A custom `constraint = ...` expression was false. |
| 2004 | 0x7D4 | `ConstraintOwner` | `owner = ...` constraint violated. |
| 2006 | 0x7D6 | `ConstraintSeeds` | PDA seeds/bump didn't derive the passed address. Most common PDA bug. |
| 2011 | 0x7DB | `ConstraintClose` | `close = ...` target mismatch. |
| 2012 | 0x7DC | `ConstraintAddress` | `address = ...` constraint violated (wrong pubkey). |
| 2014 | 0x7DE | `ConstraintTokenMint` | Token account's mint ≠ expected mint. |
| 2015 | 0x7DF | `ConstraintTokenOwner` | Token account's owner ≠ expected owner. |
| 3002 | 0xBBA | `AccountDiscriminatorMismatch` | Account is the wrong type (discriminator differs). |
| 3003 | 0xBBB | `AccountDidNotDeserialize` | Account data couldn't be deserialized into the type. |
| 3007 | 0xBBF | `AccountOwnedByWrongProgram` | Account owned by a different program than expected. |
| 3012 | 0xBC4 | `AccountNotInitialized` | Expected an initialized account; it's empty/uninitialized. Did the init tx land? |
| 3014 | 0xBC2…→0xBC2 | `AccountNotAssociatedTokenAccount` | Passed account isn't the canonical ATA. |
| 4100 | 0x1004 | `DeclaredProgramIdMismatch` | `declare_id!` ≠ deployed program id (redeploy/rebuild). |

> Exact 2000-range names/messages are in Anchor `lang/src/error.rs`. If a code
> is in a framework range but you don't have the name, look it up there (pin the
> version the program was built with — ranges are stable across recent Anchor).

### Decoding an Anchor user error (`>= 6000`)

`code = 6000 + (enum index)`. So `Custom(6001)` = the **second** variant in the
program's `#[error_code]` enum. Get the name from the IDL (§6):

```ts
const idx = 6001 - 6000;                 // 1
const e = idl.errors?.find(x => x.code === 6001);
console.log(e?.name, "—", e?.msg);       // e.g. "SlippageExceeded — ..."
```

## 4. SPL Token program (`TokenError`)

Program id `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` (Token-2022:
`TokenzQd…` shares 0–19 and adds extension errors above). Codes are the enum
index, printed as `custom program error: 0x..`.

| Code | Hex | Name | Meaning |
|---|---|---|---|
| 0 | 0x0 | `NotRentExempt` | Lamport balance below rent-exempt threshold. |
| 1 | 0x1 | `InsufficientFunds` | Insufficient funds for the transfer/burn. |
| 2 | 0x2 | `InvalidMint` | Invalid mint. |
| 3 | 0x3 | `MintMismatch` | Account not associated with this mint. |
| 4 | 0x4 | `OwnerMismatch` | Owner does not match. |
| 5 | 0x5 | `FixedSupply` | Fixed supply (can't mint more). |
| 6 | 0x6 | `AlreadyInUse` | Account already in use / initialized. |
| 7 | 0x7 | `InvalidNumberOfProvidedSigners` | Wrong number of multisig signers provided. |
| 8 | 0x8 | `InvalidNumberOfRequiredSigners` | Bad multisig `m`/`n`. |
| 9 | 0x9 | `UninitializedState` | State is uninitialized. |
| 10 | 0xA | `NativeNotSupported` | Instruction doesn't support native SOL tokens. |
| 11 | 0xB | `NonNativeHasBalance` | Non-native account can only be closed at zero balance. |
| 12 | 0xC | `InvalidInstruction` | Invalid instruction. |
| 13 | 0xD | `InvalidState` | State invalid for the requested operation. |
| 14 | 0xE | `Overflow` | Arithmetic overflow. |
| 15 | 0xF | `AuthorityTypeNotSupported` | Account doesn't support that authority type. |
| 16 | 0x10 | `MintCannotFreeze` | Mint has no freeze authority. |
| 17 | 0x11 | `AccountFrozen` | Account is frozen. |
| 18 | 0x12 | `MintDecimalsMismatch` | Provided decimals ≠ mint decimals (`*_checked` ix mismatch). |
| 19 | 0x13 | `NonNativeNotSupported` | Instruction doesn't support non-native tokens. |

> Token-2022 (`TokenzQd…`) returns these same 0–19 plus higher codes for
> extensions (transfer hooks, transfer fees, etc.). If a Token-2022 code is
> `>= 20`, look it up in `solana-program/token-2022` `program/src/error.rs`.

## 5. System program (`SystemError`)

Program id `11111111111111111111111111111111`. Common returns:

| Name | Meaning / first check |
|---|---|
| `AccountAlreadyInUse` | An account with that address already exists (re-creating a PDA/account). |
| `ResultWithNegativeLamports` | Transfer/withdraw exceeds balance ("insufficient funds" at system level). |
| `InvalidProgramId` | Can't assign the account to that program id. |
| `InvalidAccountDataLength` | Requested allocation length is invalid. |
| `MaxSeedLengthExceeded` | `createWithSeed` seed too long. |
| `AddressWithSeedMismatch` | Derived address ≠ provided address (wrong base/seed/owner). |
| `NonceNoRecentBlockhashes` / `NonceBlockhashNotExpired` / `NonceUnexpectedBlockhashValue` | Durable-nonce advance problems. → `landing-transactions.md` |

Many "create account" failures surface as `InstructionError(i, Custom(0))`
from the System program — that's `AccountAlreadyInUse`.

## 6. Resolving an UNKNOWN code

### Step A — identify which program threw it

The runtime stack in the logs brackets the failing program. The **last
`Program <id> invoke` before the failure** is the culprit:

```
Program <ID> invoke [1]
  Program log: Instruction: Swap
Program <ID> failed: custom program error: 0x1771
```

From a signature via CLI:

```bash
solana confirm -v <SIGNATURE>          # full logs + status
solana program show <PROGRAM_ID>       # confirm it's deployed / who owns it
```

Map the id: `Tokenkeg…`→SPL Token, `TokenzQd…`→Token-2022,
`11111111…`→System, `ATokenGP…`→Associated Token, `ComputeBudget…`→Compute
Budget. Anything else → an app program; fetch its IDL.

### Step B — decode against that program

- **Code in a Solana/SPL/Anchor-framework range** → use §2–§5.
- **Code `>= 6000`** → Anchor **user** error → fetch the IDL `errors` array.

Fetch an on-chain Anchor IDL:

```bash
anchor idl fetch <PROGRAM_ID> --provider.cluster mainnet -o idl.json
# then: jq '.errors[] | select(.code==6001)' idl.json
```

```ts
import { Program } from "@coral-xyz/anchor";
const idl = await Program.fetchIdl(programId, provider);
const hit = idl?.errors?.find(e => e.code === 6001);
console.log(hit?.name, hit?.msg);
```

If the program has **no published IDL**, read its source (`error.rs` /
`#[error_code]` enum) — the Nth variant (0-based) = `6000 + N`. For non-Anchor
programs, the `Custom(n)` mapping is whatever that program's error enum defines;
there is no universal table — read the source.

> Never guess a `>= 6000` code from another program's table. If you cannot fetch
> the IDL or source, report the program id + raw code and say it's unresolved
> rather than inventing a meaning.

## 7. Compact lookup table

| Code / Variant | Layer | Program | Meaning | First thing to check |
|---|---|---|---|---|
| `Custom(0x0)` | Custom | SPL Token | `NotRentExempt` | Fund account to rent-exempt min |
| `Custom(0x1)` | Custom | SPL Token | `InsufficientFunds` | Token balance vs amount |
| `Custom(0x3)` | Custom | SPL Token | `MintMismatch` | Token acct's mint ≠ expected |
| `Custom(0x4)` | Custom | SPL Token | `OwnerMismatch` | Token acct owner / authority |
| `Custom(0x11)` | Custom | SPL Token | `AccountFrozen` | Mint froze the account |
| `Custom(0x0)` | Custom | System | `AccountAlreadyInUse` | Account/PDA already exists |
| `Custom(2006/0x7D6)` | Anchor fw | App (Anchor) | `ConstraintSeeds` | PDA seeds + bump derivation |
| `Custom(3012/0xBC4)` | Anchor fw | App (Anchor) | `AccountNotInitialized` | Did init land? right address? |
| `Custom(3002/0xBBA)` | Anchor fw | App (Anchor) | `AccountDiscriminatorMismatch` | Passed wrong account type |
| `Custom(>=6000/0x1770)` | Anchor user | App (Anchor) | program-specific | Fetch IDL `errors` array |
| `MissingRequiredSignature` | Instruction | runtime | signer missing | `isSigner` flags + all keypairs signed |
| `ComputationalBudgetExceeded` | Instruction | runtime | out of CU | Raise CU limit (`landing-transactions.md`) |
| `ProgramFailedToComplete` | Instruction | runtime | program panicked | Read panic line in logs |
| `IncorrectProgramId` | Instruction | runtime | wrong owner/program | Account list order & owners |
| `InsufficientFundsForRent` | Transaction | runtime | acct below rent after exec | Don't drain; keep rent reserve |
| `BlockhashNotFound` | Transaction | runtime | stale/invalid blockhash | Re-fetch blockhash; right cluster |
| `AlreadyProcessed` | Transaction | runtime | same sig landed | It already succeeded — stop retrying |

---

**Quick algorithm:** read the structured `err` → identify layer (Transaction vs
Instruction vs `Custom`) → for `Custom`, find the throwing program in the logs →
map the program id → decode the number against that program's table or IDL. Then
go to `common-failures.md` for the fix.

**Sources** (verify codes here — pin the program's build version):
[InstructionError](https://docs.rs/solana-program/latest/solana_program/instruction/enum.InstructionError.html) ·
[TransactionError](https://docs.rs/solana-sdk/latest/solana_sdk/transaction/enum.TransactionError.html) ·
[Anchor `lang/src/error.rs`](https://github.com/coral-xyz/anchor/blob/master/lang/src/error.rs) ·
[SPL TokenError `error.rs`](https://github.com/solana-program/token/blob/main/interface/src/error.rs) ·
[SystemError](https://docs.rs/solana-system-interface/latest/solana_system_interface/error/enum.SystemError.html)
