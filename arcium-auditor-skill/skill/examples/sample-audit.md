# Worked Mini-Audit

A small, deliberately-vulnerable Arcium computation reviewed end-to-end with the
9-check pass. Shows how to go from code → findings → report excerpt. The target is a
toy "encrypted tip jar": users tip an encrypted amount; a callback pays the recipient.

## Target code (vulnerable)

**Circuit:**
```rust
#[encrypted]
mod circuits {
    use arcis_imports::*;

    pub struct Tip { amount: u64 }

    #[instruction]
    pub fn settle_tip(tip: Enc<Shared, Tip>, pot: Enc<Mxe, u64>) -> Enc<Mxe, u64> {
        let t = tip.to_arcis();
        let p = pot.to_arcis();
        pot.owner.from_arcis(p + t.amount)   // credits from ciphertext amount
    }
}
```

**Queue handler:**
```rust
pub fn settle_tip(ctx: Context<SettleTip>, offset: u64, nonce: u128, ct: [u8;32]) -> Result<()> {
    let args = ArgBuilder::new()
        .plaintext_u128(nonce)               // Shared input, but no pubkey
        .encrypted_u64(ct)
        .plaintext_u128(ctx.accounts.pot.mxe_nonce)
        .account(ctx.accounts.pot.key(), 8, 32);
    let recipient_cb = CallbackAccount { pubkey: ctx.accounts.recipient.key(), is_writable: true };
    queue_computation(ctx.accounts, offset, args.build(),
        vec![SettleTipCallback::callback_ix(offset, &ctx.accounts.mxe_account, &[recipient_cb])?], 1, 0)?;
    Ok(())
}
// SettleTip accounts: `recipient: UncheckedAccount` (no constraint), no Signer gating who recipient is
```

**Callback:**
```rust
#[arcium_callback(encrypted_ix = "settle_tip")]
pub fn settle_tip_callback(ctx, output: SignedComputationOutputs<SettleTipOutput>) -> Result<()> {
    let out = output.verify_output(&ctx.accounts.cluster_account, &ctx.accounts.computation_account)?;
    let pay = out.field_0.ciphertexts[0]; // (illustrative) pays `pot` to recipient
    **ctx.accounts.vault.try_borrow_mut_lamports()? -= pay_lamports;
    **ctx.accounts.recipient.try_borrow_mut_lamports()? += pay_lamports;
    Ok(())
}
```

## The 9-check pass

| # | Check | Result |
|---|-------|--------|
| 1 | ArgBuilder order/type | ⚠ **F-01** — `Enc<Shared, Tip>` missing `.x25519_pubkey()` before nonce → garbage amount |
| 2 | `.account()` offset | ⚠ **F-02** — offset `8` hardcoded with no layout comment/test; unverified against `Pot` struct |
| 3 | Callback trust root | ⚠ **F-03** — `recipient` never constrained/signer-gated at queue time → any caller sets recipient = themselves |
| 4 | Three-way ordering | ✅ single account, consistent |
| 5 | Abort-path lock clear | ⚠ **F-04** — bare `?` on `verify_output`; no lock, but also no abort unwind if locks added later |
| 6 | Overflow/underflow | ⚠ **F-05** — `p + t.amount` is `u64`, wraps silently; no u128 |
| 7 | Plaintext↔ciphertext binding | ⚠ **F-06 (Critical)** — pot credited from the *encrypted* tip amount, not a plaintext transfer → free inflation |
| 8 | Nonce/first_bet | ✅ no first-time branch |
| 9 | Rent floor on drain | ⚠ **F-07** — vault debit not capped at `balance - rent_exempt` → tx-reject strand |
| + | verify_output | ✅ present |

## Report excerpt

```markdown
### F-06 — Tip pot credited from unauthenticated ciphertext  (Severity: Critical)
Location: encrypted-ixs/src/lib.rs (settle_tip), instructions/settle_tip.rs
Check: #7 — Plaintext↔ciphertext binding
Description: The circuit credits the pot with `t.amount`, a value taken directly from
the user's `Enc<Shared, Tip>` ciphertext. Ciphertext is unauthenticated input in
Arcium; nothing ties `amount` to an on-chain lamport transfer.
Failure scenario: An attacker transfers 0 lamports but encrypts `amount = 10^9 SOL`.
The pot inflates by that amount; the settle callback then pays the inflated pot out
of the shared vault, draining other users' funds.
Recommendation: Pass the tip amount as a plaintext `net_tip: u64` bound to the
actual transfer, and credit the pot from `net_tip`. Keep only privacy-relevant
fields (if any) in ciphertext. (Remediation pattern: see the `arcium` skill.)

### F-03 — Payout recipient unbound at queue time  (Severity: Critical)
Location: instructions/settle_tip.rs (SettleTip accounts)
Check: #3 — Callback identity trust root
Description: `recipient` is an `UncheckedAccount` on the queue ix with no constraint,
and the ix has no signer that authorizes who the recipient is. The callback pays
whatever pubkey was bound. Because the queue side is unconstrained, any caller binds
their own address.
Failure scenario: Attacker calls settle_tip with recipient = attacker → receives the
pot regardless of who the tip was for.
Recommendation: Constrain `recipient` at queue time (PDA-derive from the tip record
or require the intended recipient as a checked field) and gate the action with the
appropriate Signer.
```

**Takeaway:** every finding names the check it came from, shows a concrete exploit,
and the appendix records the ✅ rows too — a clean coverage table is part of the
deliverable.
