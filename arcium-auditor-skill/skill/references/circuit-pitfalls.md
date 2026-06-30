# Arcis Circuit Pitfalls

The encrypted-ixs circuit is a second execution surface a generic Solana auditor
never sees. Its rules differ from normal Rust in ways that produce **silent wrong
results**, never panics. Review every `#[encrypted]` circuit fn against these.

## Overflow / underflow {#overflow--underflow}

**There is no overflow trap, no `checked_*`, no panic in MPC.** Arithmetic wraps.

- **Overflow:** `amount * total` overflows `u64` at small magnitudes — a parimutuel
  `amount * total / pool` can wrap before pools reach ~4.3 SOL. Always compute
  products in `u128`, divide, then narrow:
  ```rust
  let payout = ((amount as u128 * total as u128) / pool as u128) as u64;
  ```
- **Underflow:** a secret subtraction wraps to a near-`u64::MAX` value. Guard every
  one — Arcis has no `checked_sub`:
  ```rust
  let remaining = if pool >= net_bet { pool - net_bet } else { 0 };
  ```
- **Division by secret zero:** both branches of an `if` execute in MPC, so a guarded
  divide still runs the divide. Use a safe-divisor pattern (replace a zero divisor
  with `1` before dividing, then zero the result), never a branch that "skips" it.

**Audit:** for each `*` over stakes/pools confirm `u128` intermediates; for each `-`
confirm a `>=` guard; confirm an overflow-boundary test exists.

## Reveal boundary {#reveal-boundary}

`.reveal()` (and `.from_arcis()` / sealing) is the **only** declassification point.

- `.reveal()` and `.from_arcis()` **cannot be called inside a non-constant
  conditional** (`if`/`match` arm/guard) — both branches execute, so a conditional
  reveal leaks regardless of the condition. Flag any reveal inside a secret-dependent
  branch.
- **Over-revealing:** confirm only the intended fields are revealed. Revealing both
  pools when only the winner+price should be public leaks aggregate state.
- **Wrong owner on persisted state:** `Enc<Mxe, T>` for state re-read across
  computations; `Enc<Shared, T>` for a value sealed back to one user. Using `Shared`
  for persisted/aggregate state leaks it to one client's x25519 key and yields
  garbage when later read with a different key/nonce (silent). See
  [callback-trust-model.md](callback-trust-model.md) and the `arcium` skill's
  Encryption Context table.

## Nonce & `first_bet` state-init {#nonce--first_bet-state-init}

Arcium computations can abort and retry. State-init branches must distinguish
"first ever" from "retry" correctly.

**❌ Vulnerable:**
```rust
.plaintext_bool(total_positions_count == 0)  // counter bumped in handler BEFORE mpc
```
On a retry after an aborted place, `count > 0` already, so the circuit wrongly
treats the pool as initialized and reads empty/garbage MXE ciphertext.

**✅ Fixed:**
```rust
.plaintext_bool(mxe_nonce == 0)  // mxe_nonce stays 0 until a successful callback writes one
```
The MXE nonce flips to a real value only in the *success* callback, so it correctly
marks first-vs-subsequent across retries. Residual ~1/2^128 collision is acceptable.

Also: **nonce reuse** in client encryption garbles output — each `encrypt()` needs a
fresh 16-byte nonce. And the on-chain idempotency marker (`placed_at`, `claimed`)
must be **written only in the success callback**, never in the pre-MPC handler.

## Fixed-shape constraints {#fixed-shape}

MPC requires statically-known shapes. Flag in any circuit:
- variable-length loops (`while`, `break`, `continue`) — only fixed `for` bounds;
- dynamic collections (`Vec`, `String`, `HashMap`) — use `[T; N]`;
- `match`/`if let` over secret values execute **all reachable arms** (cost = sum);
- last `match` arm cannot carry a guard.

These are correctness/cost issues; usually caught by `arcium build`, but a review
should still confirm no secret-dependent control flow is assumed to short-circuit.

## Arcis type limits {#type-limits}

Circuit-adjacent types use `u8` constants, **not** Rust enums (Arcis limitation) —
e.g. `side: u8` (0/1), `outcome: u8`. Risk: an out-of-range value desyncs circuit
and program. Confirm the program validates ranges on-chain (e.g.
`require!(side <= 1)`) so ciphertext/plaintext can't carry an undefined variant.
