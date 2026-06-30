# Arcium Vulnerability Classes — Deep Dives

Vulnerable vs fixed snippets for the classes most likely to ship. Anonymized
illustrations of real patterns. Pair with [audit-checklist.md](audit-checklist.md)
(detect-recipes + severity) and [callback-trust-model.md](callback-trust-model.md)
(the trust chain).

---

## 1. ArgBuilder ordering/type fidelity {#1-argbuilder-orderingtype-fidelity}

The arg chain is positional and untyped against the circuit. These all compile.

**Circuit signature:**
```rust
#[instruction]
pub fn place_private_bet(
    input: Enc<Shared, PositionInput>,   // { side: u8 }
    state: Enc<Mxe, EncryptedMarketState>, // { yes_pool, no_pool }
    net_bet: u64,
    first_bet: bool,
) -> ...
```

**❌ Vulnerable — missing `.x25519_pubkey()` for the Shared input:**
```rust
let args = ArgBuilder::new()
    .plaintext_u128(nonce)        // Shared input needs the pubkey FIRST
    .encrypted_u8(side)
    .plaintext_u128(mxe_nonce)
    .account(market_pda, OFFSET, SIZE)
    .plaintext_u64(net_bet)
    .plaintext_bool(first_bet);
```
Result: decrypts to garbage, silently. No error, wrong side recorded.

**✅ Fixed:**
```rust
let args = ArgBuilder::new()
    .x25519_pubkey(pub_key)       // Shared: pubkey → nonce → ciphertext(s)
    .plaintext_u128(nonce)
    .encrypted_u8(side)
    .plaintext_u128(mxe_nonce)    // Mxe: nonce → ciphertext(s), no pubkey
    .account(market_pda, OFFSET, SIZE)
    .plaintext_u64(net_bet)
    .plaintext_bool(first_bet);
```

Also flag: folding two scalars into one `.encrypted` call (each scalar = its own
`[u8; 32]`), and any arg whose position differs from the circuit parameter order.

---

## 2. `.account()` offset drift {#2-account-offset-drift}

```rust
// Offset hand-computed from the #[account] struct field layout:
// 8 (disc) + 8 (market_id) + 200 (question) + 1 (len) + 32 (creator)
//   + 32 (resolver) + 8 (total_positions_count) = 289
const ENCRYPTED_STATE_OFFSET: u32 = 289;
const ENCRYPTED_STATE_SIZE: u32 = 64; // 32 * 2 ciphertexts
...
.account(market_pda, ENCRYPTED_STATE_OFFSET, ENCRYPTED_STATE_SIZE)
```

**The bug:** someone inserts a `bump: u8` or reorders `resolver` above `creator` in
the struct, but leaves `289`. MPC now reads from the wrong byte — silent corruption
of pool state for every computation.

**Audit:** recompute the offset by hand from the live struct; confirm
`SIZE == 32 * n_ciphertexts`; confirm encrypted fields are contiguous and a test or
comment pins the layout. Treat the constant as a layout assertion that nothing
enforces — your recomputation *is* the enforcement.

---

## 3. Ciphertext value forgery {#3-ciphertext-value-forgery}

**❌ Vulnerable circuit — credits the pool from the *encrypted* amount:**
```rust
let bet = input.to_arcis();
yes_pool = yes_pool + bet.amount;   // attacker encrypts a huge amount → free pool share
```
The attacker transfers 0.1 SOL on-chain but encrypts `amount = 1_000_000 SOL`.

**✅ Fixed — credit from the plaintext stake bound to the lamport transfer:**
```rust
// net_bet is plaintext, equals the actual on-chain transfer; only `side` is private
let side = input.to_arcis().side;
if side == YES { yes_pool = yes_pool + net_bet } else { no_pool = no_pool + net_bet };
```

Rule: **ciphertext may decide privacy-only fields (which side), never fund-bearing
quantities.** Trace every value that scales a payout to a plaintext + transfer.

---

## 4. Abort-path lock strand {#4-abort-path-lock-strand}

**❌ Vulnerable:**
```rust
#[arcium_callback(encrypted_ix = "claim_payout")]
pub fn claim_payout_callback(ctx, output: SignedComputationOutputs<...>) -> Result<()> {
    let out = output.verify_output(&cluster, &computation)?; // `?` reverts on abort
    // ... lock set at queue time never clears → position frozen forever
}
```

**✅ Fixed:**
```rust
let out = match output.verify_output(&cluster, &computation) {
    Ok(o) => o,
    Err(_) => {
        ctx.accounts.market.computation_pending = false;
        ctx.accounts.position.claim_in_progress = false;
        return Ok(()); // commit the unlock
    }
};
```

Related liveness foot-gun (**check 9**): even on the `Ok` path, a transfer that
leaves the vault in `(0, rent_exempt)` makes the runtime reject the whole tx → same
strand. Cap the payout:
```rust
let payable = computed_payout.min(vault_balance.saturating_sub(rent_exempt))
                             .min(total_pool); // solvency cap
```

---

## 5. Missing `verify_output` — forged MPC results {#5-missing-verify_output-forged-mpc-results}

**❌ Vulnerable:** the callback reads `output.field_0...` directly without
`verify_output`. Anyone who can invoke the callback supplies arbitrary "MPC" output
→ arbitrary payout. **Critical, always.**

**✅ Fixed:** every callback verifies before using output, against the
Arcium-pinned `cluster_account` / `computation_account` (themselves pinned by
`address = derive_*`). See [callback-trust-model.md](callback-trust-model.md).

Output access is positional and fragile — `field_0.field_0.ciphertexts[0]`,
`.nonce`, tuple returns nest `field_0/field_1`. A mis-indexed field reads the wrong
ciphertext; cross-check indices against the circuit's return tuple shape.

---

## 6. Three-way callback misordering {#6-three-way-callback-misordering}

Covered in [callback-trust-model.md](callback-trust-model.md#three-way-ordering-check-4-in-one-diagram).
Symptom: funds routed to the wrong account with no error. Detect by diffing the
`CallbackAccount` slice ↔ `callback_ix(&[...])` array ↔ struct field order.

---

## 7. Comp-def supply chain {#7-comp-def-supply-chain}

```rust
// OffChain circuit source MUST pin both the hash and a content-addressed URL
init_computation_def(ctx.accounts, Some(CircuitSource::OffChain(OffChainCircuitSource {
    source: GATEWAY_URL.to_string(),     // ❌ mutable https:// host → operator can swap bytecode
    hash: circuit_hash!("place_private_bet"),
})))
```

- **Flag** an `OffChain` source whose URL is a mutable host without the
  `circuit_hash!` pin, or a hash not derived from the built circuit.
- Content-addressed (IPFS/CID) + pinned hash is the safe shape: the on-chain comp
  def then commits to exact bytecode the cluster must run.

**Severity:** High (operator/MITM can substitute circuit logic).

---

## 8. Macro-string mismatch {#8-macro-string-mismatch}

The `#[instruction]` fn name string must be identical across:
`#[arcium_callback(encrypted_ix = "NAME")]`, `comp_def_offset("NAME")`, and the
`#[init_computation_definition_accounts]` / `#[queue_computation_accounts]` /
`#[callback_accounts("NAME")]` macros. A typo wires a different circuit/comp-def —
silent. Grep the name across all five sites.

---

## 9. Nonce / `first_bet` retry corruption {#9-nonce--first_bet-retry-corruption}

See [circuit-pitfalls.md — Nonce & first_bet](circuit-pitfalls.md#nonce--first_bet-state-init).
The init branch must test `mxe_nonce == 0`, never a counter incremented in the
handler before the MPC runs.
