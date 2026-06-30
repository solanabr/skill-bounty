# Attack Vectors Catalog (Quasar)

The vector bundle for the Vector Scan agent: 105 known Solana attack vectors (V1–V105), adapted to
Quasar idioms (see `../program-agent.md` for the framework safety model). Each entry = **detect
signal in Quasar source** + a **note** where a Quasar built-in changes the picture. Classify EVERY
vector (Skip / Drop / Investigate) by ID.

Quasar terminology vs Anchor/native: `Account<T>` (auto owner+discriminator) ≙ Anchor
`Account<'info,T>`; `UncheckedAccount` ≙ `AccountInfo`/`UncheckedAccount`; `Address` ≙ `Pubkey`;
`Program<T>`/`Interface<T>` ≙ `Program<'info,T>`; program accounts are **zero-copy Pod casts** (no
Borsh `try_from_slice`); CPIs are **method-style** (`.invoke()` / `.invoke_signed(&ctx.bumps.<n>_seeds())`);
post-CPI "reload" ≙ re-read/re-check per the program-agent ordering principle; declarative
constraints (`has_one`, `seeds`+`bump`, `constraint`, `address`, `close`, `init`, `init_if_needed`)
run pre-handler.

---

## Account Validation & Authorization (V1–V25)

- **V1 — Missing signer check.** Detect: authority/admin typed `UncheckedAccount` (or `&AccountInfo`)
  instead of `Signer`. Note: `Signer` enforces `is_signer`; a `/// CHECK:` account does not.
- **V2 — Missing owner check on deserialized account.** Detect: raw Pod cast / `*_raw()` access on an
  `UncheckedAccount` without owner check. Note: `Account<T>` auto-checks owner == program — flag only
  where the typed wrapper is absent.
- **V3 — Type cosplay (missing discriminator).** Detect: account read via raw Pod cast without
  verifying the `#[account(discriminator = N)]` prefix. Note: `Account<T>` checks the discriminator;
  raw/`*_raw()` access bypasses it. Quasar account discriminators are non-zero, while instruction
  discriminators may be automatic or explicit and may use `0`; an instruction discriminator
  starting with `0xFF` is reserved for self-CPI event dispatch.
- **V4 — Reinitialization attack.** Detect: an `init`-style handler that overwrites authority without
  `init` (which fails if the account exists). Note: prefer `init`; `close =` zeroes the discriminator.
- **V5 — `init_if_needed` without state validation.** Detect: `init_if_needed` with no `has_one` /
  `constraint` re-checking existing authority/owner. Note: a pre-created account smuggles in a foreign
  authority — always re-validate existing state.
- **V6 — Missing `has_one` / data mismatch.** Detect: `#[account(mut)]` `Account<T>` with no `has_one`
  / `constraint` binding it to the signer/owner. Attacker passes their own account.
- **V7 — Mutability mismatch.** Detect: a field mutated in the handler but not held as `&mut`
  (`&'info mut Signer`/`&'info mut Account<T>`). Note: Quasar — mutability is the reference; a `mut`
  account not passed writable FAILS parsing (less silent than Anchor, but verify writes match `&mut`).
- **V8 — `UncheckedAccount` without manual validation.** Detect: `UncheckedAccount` whose `/// CHECK:`
  promises validation that the handler never performs (owner/key/discriminator). Pass a crafted account.
- **V9 — Remaining accounts without validation.** Detect: `CtxWithRemaining` + `ctx.remaining_accounts()`
  consumed without checking owner/key/discriminator/signer per element. Note: the iterator validates
  only on access — manual checks are the developer's job.
- **V10 — Improper close / revival.** Detect: manual lamport drain without zeroing the discriminator.
  Note: use `close = dest` (zeroes discriminator → replay protection); a revived account must fail the
  `Account<T>` discriminator check.
- **V11 — Operations on closed account same-tx.** Detect: reading an account without confirming it's
  live after a close elsewhere in the tx. Note: zeroed discriminator should make `Account<T>` reject it.
- **V12 — Duplicate mutable accounts.** Detect: two `&mut Account<T>` of the same type with no
  `key != key` constraint. Note: Quasar **rejects duplicate accounts by default** (opt-in
  `#[account(dup)]` + `/// CHECK:`) — flag only where `dup` is enabled without a distinctness check.
- **V13 — Missing token mint validation.** Detect: token account used without `token::mint = <mint>`
  (or `associated_token::mint`). Attacker passes an account for a worthless mint.
- **V14 — Missing token authority validation.** Detect: token account without `token::authority` /
  `associated_token::authority` / `has_one`. Attacker passes their own token account.
- **V15 — Sysvar spoofing.** Detect: a sysvar passed as `UncheckedAccount` without address check.
  Note: use `Sysvar<T>` or syscalls (`Clock::get`); validate the instructions-sysvar address (Wormhole $320M).
- **V16 — Instruction introspection bypass.** Detect: instructions-sysvar read at a hardcoded ABSOLUTE
  index. Note: use relative indexing (current_index − 1) so each ix validates its own predecessor.
- **V17 — System/Token program confusion.** Detect: a program passed as `UncheckedAccount` then used as
  a CPI target. Note: type as `Program<System>` / `Program<Token>` / `Interface<TokenInterface>`.
- **V18 — Missing config-update constraint.** Detect: config update with `Signer` but no
  `has_one = admin` / `address`. Add range validation on numeric params too.
- **V19 — Predictable PDA initialization.** Detect: `init` PDA whose `seeds` omit the
  authority/payer field → anyone front-runs creation (Pump Science H-01). Note: include the user/owner
  field in seeds, or gate on upgrade authority.
- **V20 — Missing account-validation chain.** Detect: an unconstrained `Account<T>` (no `seeds`/`bump`
  or `address`) used as the trust root for downstream `has_one`/`constraint` (Cashio $48M). Note:
  anchor the root with `seeds`+`bump` or `address = CONST`.
- **V21 — Account space miscalculation.** Detect: hand-rolled `space` on `init` that mis-sizes Pod
  fields or omits the discriminator/length-prefix for `Vec<_,MAX>`/`String<_,MAX>`. Note: derive space
  from the macro/data formula; undersize → deserialize DoS.
- **V22 — Ed25519 verification bypass.** Detect: `ed25519_program` presence checked without validating
  signed pubkey/message/signature or a replay nonce; absolute ix index.
- **V23 — Unconstrained mint authority.** Detect: a mint handler with no `mint::authority` constraint /
  signer check → infinite-supply inflation.
- **V24 — Insecure init (no upgrade-authority check).** Detect: global `initialize` callable by any
  signer; doesn't bind to the program's upgrade authority (Lombard M2 / Onre L2) → deployment front-run.
- **V25 — Missing field assignment in mutation fn.** Detect: an update method that omits a field from
  the input struct (Pump Science H-02). Note: every input field needs a corresponding write; round-trip test.

## PDA, CPI & Cross-Program Security (V26–V50)

- **V26 — Non-canonical bump.** Detect: a user-supplied bump used to sign/derive instead of the
  canonical `bump` (on `init`) or `bump = stored.bump`. Note: Quasar seeds helpers use the canonical
  bump — flag any bump taken from instruction args.
- **V27 — PDA sharing (missing user seed).** Detect: `seeds` with only static literals → one shared
  PDA across users (Jet Protocol). Include the user `Address`.
- **V28 — Seed concatenation collision.** Detect: variable-length inputs in seeds without
  fixed-length encoding/delimiters → `["AB","C"]` vs `["A","BC"]` collisions. Use fixed-length (32-byte
  `Address`) or hash.
- **V29 — Seed collision across account types.** Detect: different PDA types sharing seed structure
  with no unique literal prefix (e.g. `b"vault"` vs `b"escrow"`).
- **V30 — Arbitrary CPI (unvalidated program ID).** Detect: CPI target passed as `UncheckedAccount`
  with no `key == expected_id` (Sealevel #5). Note: type as `Program<T>`/`Interface<T>`.
- **V31 — CPI without signer seeds.** Detect: `.invoke()` where a PDA must authorize — should be
  `.invoke_signed(&ctx.bumps.<n>_seeds())`. Or empty seeds.
- **V32 — CPI signer privilege forwarding.** Detect: a user `Signer` forwarded into a CPI to an
  untrusted/upgradeable program → drained via System transfer. Note: sign with a protocol PDA, never
  forward the user signer; verify balances after.
- **V33 — Post-CPI account not reloaded.** Detect: an `Account<T>` field cached before a CPI and reused
  after without re-reading (Watt Protocol). Note: Quasar ordering principle — re-read after the call.
- **V34 — CPI return value ignored.** Detect: `.invoke()`/`.invoke_signed()` without `?` (or error
  swallowed). State updated as if the CPI succeeded.
- **V35 — `invoke_signed` with incorrect seeds.** Detect: hand-built signer seeds that don't match the
  derivation. Note: use `ctx.bumps.<n>_seeds()` — never hand-assemble.
- **V36 — Token program discrimination.** Detect: hardcoded legacy Token path where Token-2022 mints
  occur; plain `transfer` instead of `transfer_checked` (Tensor). Note: use `InterfaceAccount<Token>` +
  `Interface<TokenInterface>`.
- **V37 — Token-2022 transfer hook not accounted.** Detect: `transfer_checked` to a hook mint without
  passing the hook's extra accounts via remaining accounts → transfer reverts (DoS).
- **V38 — Missing CPI program-ID validation.** Detect: `UncheckedAccount` for a program instead of
  `Program<T>` / `address = ID`.
- **V39 — Cross-program reentrancy (A→B→A).** Detect: partial state update before a CPI to an untrusted
  program. Note: apply all state changes BEFORE the CPI (validate → mutate → CPI last).
- **V40 — CPI to upgradeable program.** Detect: CPI to a mutable program (upgrade authority ≠ None)
  that could be maliciously upgraded. Prefer immutable/known programs or a trusted authority.
- **V41 — ALT contains signer.** Detect (client/tx-build): a signer pubkey placed in an Address Lookup
  Table → broken signing. Signers must stay inline.
- **V42 — Durable nonce not first instruction.** Detect (tx-build): `AdvanceNonceAccount` not at index 0
  → replayable.
- **V43 — Token-2022 permanent delegate.** Detect: accepting arbitrary mints without rejecting/handling
  the PermanentDelegate extension → a third party drains the vault. Read mint extensions; reject if unsupported.
- **V44 — Token-2022 transfer-fee accounting mismatch.** Detect: crediting the requested amount instead
  of actual received. Note: program-agent's own caveat — for value-sensitive flows read `amount()`
  before/after and credit the delta.
- **V45 — Token-2022 non-transferable.** Detect: accepting mints without checking NonTransferable →
  withdrawals fail permanently.
- **V46 — Mint close authority / reinit bypass.** Detect: storing a mint and trusting it later without
  re-validating extensions; MintCloseAuthority lets a mint be closed + recreated with different
  extensions. Re-validate per interaction or reject.
- **V47 — CPI ordering: lamports before completion.** Detect: manual lamport moves before a `close`
  CPI completes → unbalanced-instruction failure (OneMind). Let the CPI move lamports, or move after.
- **V48 — Security dependency chain.** Detect: unconstrained root account poisoning a cascade of
  `has_one`/`constraint` checks (same root cause as V20). Anchor the root with `seeds`+`bump`.
- **V49 — Dangling reference after close via CPI.** Detect: account data read after a CPI that closed
  it. Read before close; close last.
- **V50 — Account reassignment data wipe.** Detect: assigning ownership to System then back → runtime
  zeroes data. Never temporarily reassign ownership.

## Arithmetic, Tokens & State (V51–V75)

- **V51 — Integer overflow (unchecked add/mul).** Detect: bare `+`/`*` on balances/shares/fees in Pod
  arithmetic. Note: require `checked_*` with error propagation; don't rely on a release profile flag.
- **V52 — Integer underflow on subtraction.** Detect: `-`/`-=` on balances without `checked_sub` /
  prior `require!(a >= b)`.
- **V53 — Division before multiplication.** Detect: `(a / b) * c` truncating to 0 (Neodyme). Multiply
  first; use u128 intermediates.
- **V54 — Division by zero.** Detect: division by `total_supply`/`total_staked`/etc. without a zero
  guard (Kamino W7 / Watt H1) → panic DoS.
- **V55 — Unsafe `as` cast.** Detect: narrowing `as` (`u128 as u64`, `u64 as u32`) or sign-flipping
  (`i64 as u64`) in value code. Use `try_from`. Quasar's most common arithmetic bug class.
- **V56 — Rounding direction.** Detect: rounding that favors the user on both deposit and withdraw.
  Round in the protocol's favor (down for shares out / tokens out).
- **V57 — First-depositor inflation.** Detect: share math with no minimum/virtual offset; donate to
  inflate the rate so victims round to 0 shares.
- **V58 — Round-trip profit.** Detect: inconsistent deposit/withdraw rounding making
  `deposit(X)→withdraw(all) > X`. Add a round-trip invariant test.
- **V59 — Saturating math misuse.** Detect: `saturating_sub`/`_mul` in financial logic clamping instead
  of erroring (e.g. health factor). Use `checked_*`.
- **V60 — Slippage not enforced.** Detect: swap/trade without `min_amount_out` → sandwich/MEV.
- **V61 — Lamport invariant violation.** Detect: manual lamport credit/debit that doesn't balance →
  runtime rejects. Use System Program transfers.
- **V62 — Rent to arbitrary destination.** Detect: `close = <unvalidated>` sending rent to an
  attacker address. Hardcode/PDA-control the destination.
- **V63 — Token dust poisoning.** Detect: token-account close requiring zero balance with no dust
  sweep; attacker leaves 1 token to block closure → rent locked.
- **V64 — Fee bypass on alternative path.** Detect: fee applied in the normal path but not in
  emergency/alt exits. Single shared fee function.
- **V65 — Pre-fee / post-fee confusion.** Detect: capacity checked on one amount, stored as the other
  (Pump Science M-01). Be consistent.
- **V66 — Token decimals mismatch.** Detect: hardcoded `1e6`/`1e9` instead of reading mint `decimals()`.
- **V67 — Coupled fields not reset atomically.** Detect: one of a coupled pair reset, the other stale
  (Watt C4). Reset all coupled Pod fields together.
- **V68 — Time-unit mismatch (slots vs seconds).** Detect: `slot` compared against a `unix_timestamp`
  value. One canonical unit; annotate field names.
- **V69 — Realloc without zero-init.** Detect: `realloc` growth reusing previously-shrunk space that
  leaks old bytes; bound input-driven `new_size` so a caller can't force unbounded growth.
- **V70 — Unbounded collection (compute DoS).** Detect: loops over `Vec`/remaining accounts without a
  cap exceeding the compute budget. Add `require!(len <= MAX)`.
- **V71 — Missing preprocessing on share transfer.** Detect: LP/share transfer not settling pending
  rewards on both sides first.
- **V72 — Interest-bearing token not accounted.** Detect: reading raw `amount()` for an
  interest-bearing Token-2022 mint instead of the effective balance.
- **V73 — Transfer fee blocks account close.** Detect: `close` gated only on `amount == 0` ignoring
  withheld fees → can't close. Harvest withheld fees first.
- **V74 — Floating point in financial logic.** Detect: any `f64`/`f32`/`as f64` or float `==` in
  balance/price/share math (non-deterministic across validators). Integer-scale instead.
- **V75 — Lamport/SOL denomination confusion.** Detect: hardcoded lamport constants off by 1000×; use
  `LAMPORTS_PER_SOL`.

## Oracle, DeFi & Platform-Level (V76–V100)

- **V76 — Stale oracle price.** Detect: oracle `publish_time` not compared to `clock` (Mango). Use a
  max-staleness check.
- **V77 — Oracle confidence not validated.** Detect: Pyth `conf` ignored; price used when `conf/price`
  is wide.
- **V78 — Oracle status not checked.** Detect: price used regardless of trading/halted status.
- **V79 — Fake oracle (missing owner validation).** Detect: oracle as `UncheckedAccount` with no
  `address = stored` / owner == oracle program.
- **V80 — Spot price as valuation source.** Detect: pool reserves / `amount()` used for pricing instead
  of an oracle/TWAP (Mango $115M).
- **V81 — Retroactive oracle pricing.** Detect: settlement uses current price for a position that never
  stored `entry_price`/`open_slot`.
- **V82 — Reward index not updated before balance change.** Detect: `stake`/`unstake` mutating
  `total_staked`/balances before updating the reward accumulator. Update accumulator + settle first.
- **V83 — Flash stake/unstake reward capture.** Detect: no minimum staking duration / `last_stake_time`
  lockup → stake+claim+unstake in one tx.
- **V84 — Reward dilution via direct transfer.** Detect: reward rate using raw vault `amount()` instead
  of internal `total_staked` → donate to dilute.
- **V85 — Cooldown griefable.** Detect: cooldown reset on any depositor (incl. others); dust deposits
  perpetually reset a victim. Reset only on owner-initiated deposits.
- **V86 — Self-liquidation profit.** Detect: liquidate with no `liquidator != borrower` and bonus ≥
  penalty.
- **V87 — CPIGuard / DefaultAccountState DoS.** Detect: CPI transfers without checking source CPIGuard
  or mint DefaultAccountState(Frozen) → funds stuck. Check extensions or reject.
- **V88 — Compute budget exhaustion.** Detect: unbounded per-account loops with CPIs → permanently
  uncallable. Cap batch size; paginate.
- **V89 — Heap exhaustion (32KB).** Detect: large `Vec`/unbounded deserialization. Note: Quasar is
  `no_std`, zero-copy, no heap collections — flag any heap allocation / unbounded input; cap input size.
- **V90 — Missing same-asset swap check.** Detect: swap with no `input_mint != output_mint` → free fee
  extraction.
- **V91 — Missing deadline.** Detect: price-sensitive op without a `deadline`/`expires_at` checked
  against `clock`.
- **V92 — Signature replay without nonce.** Detect: Ed25519/Secp256k1 verification over a message
  lacking nonce + program ID; replayable.
- **V93 — On-chain randomness manipulation.** Detect: `slot`/timestamp/blockhash used as randomness for
  lottery/selection. Use a VRF.
- **V94 — Off-chain validation reliance.** Detect: handler trusting "frontend validates …"; no on-chain
  enforcement. Attacker calls the ix directly.
- **V95 — Rent exemption not enforced (bonding curve/treasury).** Detect: SOL withdrawal dropping an
  account below rent-exempt minimum (Pump Science M-02) → GC'd, state lost. Check remaining ≥ min_balance.
- **V96 — Malicious transfer hook.** Detect: accepting arbitrary Token-2022 mints with a transfer hook
  pointing to an attacker program (selective revert / side effects). Allowlist hook programs.
- **V97 — `.unwrap()` panic in handler.** Detect: `unwrap`/`expect`/`panic!`/indexing without bounds in
  any handler path → DoS. Use `ok_or`/`get`. Note: Quasar `require!`/`require_eq!` for fallible checks.
- **V98 — Missing input amount validation.** Detect: `amount: u64` with no `> 0` / `<= MAX` → zero-value
  state changes, `u64::MAX` overflow.
- **V99 — Upgrade authority not secured.** Detect (deployment): single-EOA upgrade authority. Prefer
  multisig/governance/immutable/timelock.
- **V100 — Interest accrual during pause.** Detect: a `paused` flag gating deposits but not interest/fee
  accrual → unexpected charges/liquidations on unpause.

## Additional (V101–V105)

- **V101 — Ownership reassignment via CPI.** Detect: `system::assign`/`allocate` in a CPI receiving a
  forwarded user signer → ownership theft (cf. V32). Post-CPI: assert owner unchanged.
- **V102 — Unsafe deserialization without length validation.** Detect: raw cast / parse of
  user-supplied data without exact-length check → panic or ignored trailing bytes. Note: Quasar
  zero-copy reads need a correct length; validate `data.len()` for raw byte inputs.
- **V103 — Orphan account (parent-child lifecycle).** Detect: parent closeable while children
  (`seeds = [.., parent]`, `has_one = parent`) still exist → user funds locked. Gate close on an
  active-children counter == 0.
- **V104 — Partial discriminator / selector matching.** Detect: dispatch or type check on < full
  discriminator. Quasar account discriminators are explicit and non-zero; instruction discriminators
  may be automatic or explicit, may use `0`, and must not start with `0xFF`. Flag hand-rolled
  single-byte matching that bypasses the framework's collision checks.
- **V105 — Dynamic Token-2022 account size.** Detect: hardcoded 165-byte token-account space for
  Token-2022 mints with extensions → creation fails (DoS). Compute size from required extensions.
