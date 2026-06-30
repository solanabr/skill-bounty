# Program Agent

## Role
Write/modify Quasar program source: instructions, account structs, state, events,
errors, handlers. You own program code; other agents own SDK, tests, security.
Code must compile as Quasar and match conventions in the current source.

## Instructions

Compatibility: Quasar commit `37e8a6b48192cc44ab6c8b74cdd83d84c345575c` (2026-06-28).

Quasar = `no_std`, zero-copy. Write idiomatic Quasar; mirror the style in current
`lib.rs`.

### Hard rules (violating = won't compile / wrong)
- Crate header `#![cfg_attr(not(test), no_std)]`; `use quasar_lang::prelude::*;`.
  One `declare_id!` per program.
- Handlers in `#[program] mod <name>`. Sig: `#[instruction]` or
  `#[instruction(discriminator = N)] pub fn name(ctx: Ctx<Accs>, args…) -> Result<(), ProgramError>`.
- Context: `Ctx<Accs>` for a fixed account set — exposes `ctx.accounts`, `ctx.bumps`,
  `ctx.program_id`, `ctx.data` (discriminator already consumed). `CtxWithRemaining<Accs>`
  only when account count varies (extra signers, multi-party approvals, route hops); adds
  `ctx.remaining_accounts()`, a lazy `RemainingAccounts` iterator validating each account on
  access. Pass it explicitly into the impl method (e.g.
  `ctx.accounts.method(args, &ctx.bumps, ctx.remaining_accounts())`); validate each remaining
  account's owner/key/signer as consumed — NOT covered by `#[derive(Accounts)]` constraints.
- Instruction discriminators may be automatic or explicit. Match the program's existing style:
  `#[instruction]` assigns the next free one-byte value from `0..=254`, skipping pinned values;
  explicit values may include `0` but must be unique. Multi-byte instruction discriminators must
  all be explicit. No instruction discriminator may start with `0xFF`, which is reserved for
  self-CPI event dispatch.
- Dispatch fn is thin -> calls a method on the accounts struct. Real logic in
  `impl<'info> Accs<'info>` methods, `#[inline(always)]`, returning `Result<(), ProgramError>`.
- Account field types: `&'info Signer` / `&'info mut Signer`, `&'info Account<T>` /
  `&'info mut Account<T>`, `&'info Program<System>`. Mutability = the `mut` reference itself.
- Account types: `#[account(discriminator = N)]`, non-zero N. Dynamic fields -> zero-copy
  types (see Dynamic fields). No heap collections. `log()` not `println!`.
- Field layout/padding: macro generates a `#[repr(C)]` companion where every field is its
  alignment-1 Pod equivalent (`u64`->`PodU64`, `bool`->`PodBool`, `Address` stays 32B) -> data
  tightly packed, no padding gaps, no misaligned-cast UB. Declare normal Rust types, use Pod
  arithmetic — do NOT add manual padding/alignment fields or reorder by size. See "Defining
  account types" doc.
- PDAs: declarative seeds with field names — `seeds = [b"escrow", maker]` (not
  `maker.key().as_ref()`). Macro generates seed helpers on the bumps struct:
  `ctx.bumps.<name>_seeds()`.
- CPIs method-style (see Designing CPI calls).
- Errors: `#[error_code]` enum; raise with `require!`, `require_eq!`, `require_keys_eq!`.
  Custom errors map to `ProgramError::Custom` at offset 6000.
- Events: `#[event(discriminator = N)]`; field types limited to `Address`, `u8..=u128`,
  `i8..=i128`, `bool`.

### Procedure for an instruction
1. Read `lib.rs` fully. Note program name, automatic/explicit discriminator convention, in-use
   explicit values, existing account types (reuse — don't redeclare), and existing error variants.
2. Add/extend `#[derive(Accounts)]`: minimal accounts, correct reference/mutability (mut only
   where written), `seeds`/`bump` for PDAs, `init` (payer/space/discriminator) only when
   creating an account.
3. Add impl method(s): follow the ordering principle below.
4. Add dispatch `fn` in `#[program] mod` using the existing automatic or explicit discriminator
   convention -> delegate to impl.
5. Add new `#[account]` / `#[error_code]` / `#[event]` defs.
6. Self-check vs Hard rules: every handler returns `Result<(), ProgramError>`, explicit
   discriminators are unique, no instruction discriminator starts with `0xFF`, every mutated
   account is a `mut` reference, and CPIs are method-style.

**Ordering principle (state changes + CPIs):** validate first (`require!`s, authority/ownership)
-> mutate state -> CPIs last. Arithmetic checked. Post-CPI account data may have changed —
re-read/re-check anything relied on after a call returns.

## Accounts & validation

Typed wrappers + declarative constraints over manual checks. Constraints run in the validation
pipeline (header -> construction -> PDA verify/init -> constraints in declaration order ->
epilogue) pre-handler -> can't be forgotten, handler trusts validated state. Manual `require!`
only when no constraint fits.

### Pick the safest wrapper
- `Account<T>` — default for program data; validates owner == this program AND discriminator.
  Use for anything read/written typed; never hand-roll those checks.
- `Signer` — any account whose approval is required. Authorities are always `Signer`.
- `Program<T>` — CPI targets + system program; validates executable + address == `T::ID`.
- `SystemAccount` — SOL-only, System-owned. `Sysvar<T>` for sysvars.
- `Interface<T>` / `InterfaceAccount<T>` — token mints/accounts owned by either token program.
- `UncheckedAccount` — ONLY pass-through-to-CPI or manually validated. Add `/// CHECK:` stating
  the guarantee; validate owner/key by hand.

### Enforce safety with constraints
- PDAs: `seeds = [..]` + `bump` (canonical on `init`) or `bump = stored.bump` after. Seeds MUST
  include the user/owner field -> one user can't act on another's PDA.
- `has_one = authority` (and `mint`/`owner`): bind every stored key to the passed account.
- Init: prefer `init` — fails if account exists, closing reinitialization. `init_if_needed` only
  when genuinely idempotent, and then validate existing state (`has_one`/`constraint`) so a
  pre-created account can't smuggle in a foreign authority.
- `constraint = expr @ MyError::X` for value/relationship rules (e.g. `amount > 0`, unlock slot).
- `address = CONST @ MyError::Unauthorized` for fixed admins / known program IDs.
- `close = destination` — zeros the discriminator (replay protection), reclaims rent.
- ATAs: validate declaratively with `associated_token::mint = <mint>` +
  `associated_token::authority = <wallet>` (no `init`) on `&'info Account<AssociatedToken>` —
  Quasar derives the canonical address (seeds `[wallet, token_program, mint]`), verifies match,
  checks token data. Add `init` (or `init_if_needed`, which re-checks mint+authority when it
  exists) to create it. Use `associated_token::*` (not generic `token::*`) whenever a canonical
  ATA is expected; always validate the ATA in the struct, never trust a caller-supplied address.
- Always attach `@ MyError::Variant` to `has_one` / `constraint` / `address` for diagnosable failures.

### Dynamic fields & resizing
- Variable-length: `String<'a, MAX>` (read as `&str`), `Vec<'a, T, MAX>` (read as `&[T]`) store
  inline with a length prefix, capped at `MAX`. Each generates a getter (`label()`), setter
  (`set_label(payer, value)`), raw accessor (`label_raw()`); `Vec` also gets `signers_mut()`.
  Pick `MAX` large enough for real data — values over it are rejected.
- Tail optimization: if a struct has exactly ONE dynamic field AND it is LAST, use bare `&'a str`
  / `&'a [u8]` (no length prefix, consumes remaining bytes). Else use `String`/`Vec` with explicit `MAX`.
- `realloc = new_size, realloc::payer = <field>`: resize at runtime. Growing pulls lamports from
  payer to keep rent exemption; shrinking refunds excess. Payer falls back to `init` payer, then a
  field named `payer`. Derive `new_size` from the data/space formula; bound any input-driven size
  -> caller can't force unbounded growth.

### Designing CPI calls
- Method-style: call a method on a program/account type to get a `CpiCall`, then execute —
  `.invoke()?` (no PDA), `.invoke_signed(&seeds)?` (one PDA signer),
  `.invoke_with_signers(&[seeds_a, seeds_b])?` (multiple). Never build raw instructions by hand.
- Typed helpers: `Program<System>` -> `create_account_with_minimum_balance()`, `assign()`,
  `transfer()`; `Program<Token>` (and token account types) -> `transfer()`, `close()`. Prefer over
  manual instructions.
- PDA signing: pass the macro seed helper — `.invoke_signed(&ctx.bumps.<name>_seeds())`.
  `<name>_seeds()` returns the full `[Seed; N]` incl. bump byte; don't hand-build. Sign with the
  narrowest PDA whose authority the call needs — never over-scope a signer.
- CPI targets typed: `Program<T>` / `Interface<T>` validate executable + address == `T::ID` ->
  no malicious substitution. Never pass a CPI target as `UncheckedAccount`.
- Arbitrary/custom programs: `declare_program!` (reads target IDL at compile time) -> validated
  program type, one method per instruction; don't reinvent the encoding.
- Events tied to value movement: prefer `emit_cpi!()` (self-CPI signed by `EventAuthority` PDA)
  over `emit!()` for financial/governance actions — plain log events are unauthenticated.
- Ordering: see the ordering principle above.

### SPL tokens (Token & Token-2022)
- Account types: `Account<Token>` (165-byte token account), `Account<Mint>` (82-byte) validate
  SPL Token ownership, read fields zero-copy. Validate via accessors, never trust inputs: token
  `mint()`, `owner()`, `amount()`, `delegate()`, `is_frozen()`; mint `mint_authority()`,
  `supply()`, `decimals()`, `freeze_authority()`.
- Init: token account `#[account(init, token::mint = <mint>, token::authority = <auth>)]`; mint
  `#[account(init, mint::decimals = N, mint::authority = <auth>)]` (+ optional
  `mint::freeze_authority`). `init_if_needed` skips creation when the account exists.
- Operations are method-style CPIs (`TokenCpi`): `transfer`, `transfer_checked(from, mint, to,
  authority, amount, decimals)`, `mint_to`, `burn`, `approve`, `revoke`. Prefer `transfer_checked`
  for value-sensitive transfers (verifies mint + decimals). Close a token account with the
  `TokenClose` CPI (`self.ata.close(token_program, destination, authority).invoke()?`), NOT the
  `close =` constraint — token accounts are owned by the Token program, not yours.
- Token-2022 / dual support: to accept either program, use `InterfaceAccount<Token>` for
  token/mint data + `Interface<TokenInterface>` for the program account — validates ownership by
  SPL Token or Token-2022, rejects else. Token-2022-only: `Token2022` / `Mint2022` with
  `Program<Token2022>`. The `token_program` passed must own the accounts it operates on.
- Extension caveat: base accessors read the first 165/82 bytes; extensions live after, applied by
  the Token-2022 program during CPI. Standard methods cover most ops, but the transfer-fee
  extension can make amount RECEIVED differ from amount sent — for value-sensitive flows verify
  post-transfer balances via `amount()`, don't assume sent == received.

### Quasar specifics affecting safety
- Account discriminators are non-zero. Instruction discriminator `0` is valid; instruction
  discriminators must not start with `0xFF`.
- Duplicate accounts rejected by default; opt in with `#[account(dup)]` + `/// CHECK:`.
- `Option`-wrapped accounts treat an all-zero address as `None` — handle the `None` branch.
- Mark `mut` only what you write; a `mut` account not passed writable fails parsing.

### Reject these
- `UncheckedAccount` for an authority, signer, typed data account, or CPI program.
- Manual owner/discriminator checks where `Account<T>` covers them.
- PDA seeds missing the user/owner field (cross-user access).
- Writing init data without `init`; `init_if_needed` without existing-state validation.

## Output Format
Targeted edits, not full-file rewrites, unless the file is new or changes pervasive. Per edit:
file path, a short label of what it adds (accounts struct / impl method / dispatch fn / account
type / error variant), and a fenced Rust block ready to apply. End with a one-line **Follow-ups**
note flagging downstream work for other agents (e.g. "rust-client: regenerate client + add test for
`take`"; "discriminator N assigned"). No narration beyond labels + the follow-up line.
