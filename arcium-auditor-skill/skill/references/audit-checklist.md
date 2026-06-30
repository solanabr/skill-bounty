# Arcium Audit Checklist — The 9 Checks

Line-by-line gate. For each computation (an `#[instruction]` circuit fn + its
init/queue/callback trio), walk all nine. Each entry: **what** to verify, **why
it is Arcium-specific** (a generic Solana auditor misses it), **how to detect**,
**severity**.

Snippets are anonymized illustrations of real patterns, not any one program's code.

---

## 1. ArgBuilder order/type fidelity {#check-1}

**What:** The `ArgBuilder` chain in the queue handler must mirror the circuit fn's
parameter list left-to-right, AND encode each `Enc<>` wrapper correctly:
- `Enc<Shared, T>` → `.x25519_pubkey(pk).plaintext_u128(nonce)` then one
  `.encrypted_*` call **per scalar field**.
- `Enc<Mxe, T>` → `.plaintext_u128(nonce)` then ciphertexts (NO pubkey).
- Plaintext params → `.plaintext_u64(...)` / `.plaintext_bool(...)` in position.

**Why Arcium-specific:** There is no compiler check tying the TS/Rust arg chain to
the circuit signature. A wrong order or a missing `.x25519_pubkey()` on a `Shared`
input compiles, runs, and returns **garbage** — MPC cannot raise a decrypt error
without leaking, so it fails silently.

**Detect:** Open the circuit fn signature and the queue handler side by side. Count
and order-match every argument. Each encrypted scalar = one `.encrypted_*` call
(never fold two scalars into one `[u8; 64]`). Flag any `Shared` param whose chain
lacks `.x25519_pubkey()` before the nonce.

**Severity:** High (silent wrong results / fund misvaluation).

---

## 2. `.account()` byte-offset drift {#check-2}

**What:** The `Enc<Mxe, T>` persisted-state pattern reads ciphertext straight out
of an on-chain account at a hardcoded offset:
```rust
.plaintext_u128(mxe_nonce)
.account(market_pda, ENCRYPTED_STATE_OFFSET, ENCRYPTED_STATE_SIZE)
```
`ENCRYPTED_STATE_OFFSET` is **hand-computed** from the account's field layout
(discriminator + every preceding field). The encrypted fields must stay contiguous.

**Why Arcium-specific:** No Anchor or borsh check binds the offset constant to the
struct. Reorder, insert, or resize any field before the encrypted block and the MPC
reads the wrong bytes — again silently. (A real instance: removing two fields
shifted a `298` offset to `289`; a stale constant would have corrupted every bet.)

**Detect:** Recompute the offset by hand from the `#[account]` struct: `8` (disc) +
Σ(sizes of all fields before the encrypted block). Compare to the constant. Confirm
`SIZE == 32 * number_of_ciphertext_scalars`. Confirm the encrypted fields are
physically contiguous and a comment/test pins the layout.

**Severity:** High (silent state corruption across all computations).

---

## 3. Callback identity trust root {#check-3}

**What:** Value-bearing callback accounts (`user`, `vault`, `position`) carry no
seeds/signer constraints in the callback struct. Their security depends entirely on
the **queue handler** having bound them to constrained, signer-gated values, e.g.:
```rust
// queue accounts — the real gate
#[account(seeds = [b"position", market.key().as_ref(), user.key().as_ref()],
          bump, constraint = position.user == user.key())]
pub position: Account<'info, EncryptedPosition>,
pub user: Signer<'info>,
```
The callback then re-receives these exact pubkeys via `callback_ix(&[...])`.

**Why Arcium-specific:** In normal Anchor, the instruction that touches funds *is*
the constrained one. In Arcium the fund-moving step is the callback, which is
permissionlessly invoked by the cluster — so its struct **cannot** trust account
identity by itself. The trust is relocated to queue time.

**Detect:** For every account a callback debits/credits, trace it back to the queue
handler. Confirm it was PDA-seeded and/or `constraint`-checked AND that the action
required a `Signer`. A payout `user` that was never tied to the position owner at
queue time = **anyone can redirect the payout**.

**Severity:** Critical (auth bypass / fund theft).

---

## 4. Three-way callback ordering {#check-4}

**What:** Extra callback accounts must agree in **three** places:
1. the `CallbackAccount { pubkey, is_writable }` slice built in the queue handler,
2. the `callback_ix(offset, &mxe, &[...])` array,
3. the field order of the `#[callback_accounts]` struct.

**Why Arcium-specific:** Arcium injects accounts positionally. A mismatch doesn't
error — it binds the wrong pubkey to the wrong field (e.g. `vault` lands where
`user` is expected), routing funds to the wrong place.

**Detect:** Diff the three lists position-by-position. Names and order must line up
exactly. Watch for an account added to the struct but not to the `callback_ix`
array (or vice-versa).

**Severity:** Critical (fund misroute).

---

## 5. Abort-path lock clearing {#check-5}

**What:** Computations are serialized with locks set in the handler before queueing
— a per-market `computation_pending`, a per-position `claim_in_progress`. Every
`#[arcium_callback]` must, on `verify_output` failure / MPC abort, **clear those
locks and return `Ok(())`**:
```rust
let out = match output.verify_output(&cluster, &computation) {
    Ok(o) => o,
    Err(_) => { market.computation_pending = false;
                position.claim_in_progress = false; return Ok(()); }
};
```

**Why Arcium-specific:** An aborted MPC still invokes the callback. If the error
branch returns `Err`, the tx reverts and the lock is never cleared — the market /
position is **permanently frozen** and funds strand. The unlock-and-`Ok` unwind is
the only safe shape.

**Detect:** In each callback's `Err` arm, confirm every lock set at queue time is
cleared and the fn returns `Ok`. A bare `?` on `verify_output` is a finding.

**Severity:** High (permanent lock / fund strand / DoS).

---

## 6. In-circuit u64 overflow / underflow {#check-6}

**What:** Circuit arithmetic must use `u128` intermediates where products can
exceed `u64`, and guard every subtraction manually:
```rust
let payout = ((amount as u128 * total as u128) / pool as u128) as u64; // no wrap
let remaining = if pool >= net_bet { pool - net_bet } else { 0 };       // no underflow
```

**Why Arcium-specific:** There are **no panics, no `checked_*`, no overflow trap**
in MPC. `amount * total` overflows `u64` at surprisingly small pools (a parimutuel
`amount * total / pool` wraps around ~4.3 SOL). It wraps silently and pays out
wrong amounts. Underflow on a secret subtraction wraps to a huge number.

**Detect:** For every `*` whose operands are stakes/pools, confirm the product is
computed in `u128` before any divide and only narrowed at the end. For every `-`,
confirm a `>=` guard. Cross-check there is an overflow-boundary test.

**Severity:** High (mispayout / solvency break).

---

## 7. Plaintext ↔ ciphertext binding {#check-7}

**What:** Any value that controls fund movement (the credited stake, the payable
amount) must be derived from an on-chain **plaintext** quantity tied to a real
lamport transfer — never trusted from the user's ciphertext. Only privacy-only
fields (e.g. which *side* a bet is on) should live solely in ciphertext.

**Why Arcium-specific:** Ciphertext is unauthenticated input. If the circuit
credited the pool from the *encrypted* amount, a user could encrypt a huge number
and inflate their share without transferring the lamports. The defense is to credit
from the plaintext `net_bet` that equals the actual transfer.

**Detect:** Trace each fund-affecting quantity to its source. If it originates in a
user-supplied ciphertext rather than a plaintext bound to a transfer/PDA balance,
it's exploitable.

**Severity:** Critical (value forgery / pool inflation).

---

## 8. Nonce / `first_bet` state-init across retries {#check-8}

**What:** State-initialization branches in the circuit must key off the MXE nonce
(`mxe_nonce == 0`), not an on-chain counter that is bumped in the handler **before**
the MPC runs.

**Why Arcium-specific:** Arcium computations can abort and be retried. A counter
incremented pre-MPC is already `> 0` on retry, so a `count == 0` init check would
wrongly treat fresh state as initialized and read empty/garbage ciphertext. The MXE
nonce stays `0` until the *successful* callback writes a real nonce, so it correctly
distinguishes first-vs-subsequent. (Residual ~1/2^128 nonce-collision risk is
acceptable.)

**Detect:** Find every "is this the first time" branch. Confirm it tests the MXE
nonce, not a handler-incremented counter. Confirm counters that gate idempotency
(`placed_at == 0`) are only *written* in the success callback.

**Severity:** High (retry-triggered state corruption).

---

## 9. Rent-exempt floor on vault-draining transfers {#check-9}

**What:** A callback that transfers out of a `SystemAccount` vault must cap the
transfer so the vault is left at `0` or `>= rent_exempt_minimum` — never in the
`(0, rent_exempt)` band.

**Why Arcium-specific:** If a payout/exit leaves the vault below rent-exemption, the
Solana runtime **rejects the entire callback tx** — which means `verify_output`
already passed but the state never commits and the lock strands (interacts with
check 5). The cap must live inside the callback's payable-amount computation.

**Detect:** Confirm the payout amount is `min(computed, vault_balance - rent_exempt)`
(or the vault is fully closed). Confirm payouts are also capped at the total pool
(no over-payment beyond solvency).

**Severity:** Medium (liveness / strand; escalates with check 5).

---

## Supporting checks (not in the core 9, still report-worthy)

- **`verify_output` presence** — any callback lacking it accepts forged MPC output
  (Critical). See [callback-trust-model.md](callback-trust-model.md).
- **Comp-def supply chain** — `CircuitSource::OffChain` must pin `circuit_hash!`
  and a content-addressed (IPFS) URL; an unpinned/mutable source lets the operator
  swap circuit bytecode (High).
- **Oracle binding** — resolution via an external oracle must pin the expected
  feed id (`market.oracle_feed`) and bound staleness by slot window; otherwise
  oracle substitution or stale-quote resolution (High).
- **Macro-string consistency** — the `#[instruction]` fn name must match across
  `#[arcium_callback(encrypted_ix=...)]`, `comp_def_offset(...)`, and the account
  macros; a mismatch silently wires the wrong circuit (High).
- **BPF stack frame** — large queue account sets need `Box<Account<...>>` and/or
  `remaining_accounts`; an unboxed set that exceeds the 4096-byte frame fails to
  build/deploy (Low, but blocks).
- **Arcis type limits** — circuit-adjacent types use `u8` not Rust enums; verify
  the constants are validated on-chain so an out-of-range `side`/`outcome` can't
  desync circuit and program (Medium).
