# The Queue → Callback Trust Model

The single most important thing an Arcium auditor must internalize. Everything in
check 3, 4, and 5 derives from it. A generic Solana auditor gets this wrong because
they read the callback struct as if it were a normal instruction — it is not.

## Why the callback cannot be trusted by itself

A normal Anchor instruction is invoked by the user; its account constraints
(`seeds`, `Signer`, `constraint =`) are the security boundary. Arcium splits this:

```
 user → [QUEUE ix]  --(constrained, signer-gated)-->  queue_computation(...)
                                                            |
                                                       Arcium cluster (MPC)
                                                            |
 cluster → [CALLBACK ix]  --(permissionless, no signer)-->  your callback
```

The **callback is invoked by the cluster, not the user**. It has no user signature.
So the callback struct declares value-bearing accounts bare:

```rust
#[callback_accounts("compute_payout")]
#[derive(Accounts)]
pub struct ComputePayoutCallback<'info> {
    // --- Arcium-managed accounts: pinned by address, safe ---
    pub arcium_program: Program<'info, Arcium>,
    #[account(address = derive_comp_def_pda!(crate::COMP_DEF_OFFSET_COMPUTE_PAYOUT))]
    pub comp_def_account: Box<Account<'info, ComputationDefinitionAccount>>,
    #[account(address = derive_mxe_pda!())]
    pub mxe_account: Box<Account<'info, MXEAccount>>,
    /// CHECK: computation_account
    pub computation_account: UncheckedAccount<'info>,
    #[account(address = derive_cluster_pda!(mxe_account))]
    pub cluster_account: Box<Account<'info, Cluster>>,

    // --- Custom accounts: BARE. No seeds, no signer. ---
    #[account(mut)] pub position: Account<'info, EncryptedPosition>,
    /// CHECK: receives payout
    #[account(mut)] pub user: UncheckedAccount<'info>,
    /// CHECK: market vault
    #[account(mut)] pub market_vault: SystemAccount<'info>,
    #[account(mut)] pub market: Account<'info, Market>,
}
```

`user` is `UncheckedAccount`. `market_vault` is a bare `SystemAccount`. Nothing here
stops a malicious caller from substituting accounts — **except** that Arcium only
injects the exact pubkeys the queue handler registered. So:

## The trust chain an auditor must verify

For every fund-moving callback account, walk the chain backward:

1. **Queue-side constraint.** The same logical account on the *queue* struct must be
   PDA-seeded and/or `constraint`-checked, and the queue ix must require a `Signer`
   that authorizes the action:
   ```rust
   // queue accounts — the actual security gate
   #[account(seeds = [b"position", market.key().as_ref(), user.key().as_ref()],
             bump, constraint = position.user == user.key() @ Err::Unauthorized)]
   pub position: Account<'info, EncryptedPosition>,
   pub user: Signer<'info>,
   ```
2. **Binding.** The queue handler builds `CallbackAccount { pubkey, is_writable }`
   from those *constrained* pubkeys and passes them to `callback_ix(&[...])`.
3. **Authenticity.** The callback calls `verify_output(&cluster, &computation)` so
   forged MPC results are rejected.

If any link is missing — a payout `user` that was never tied to the position owner,
a vault not seed-derived at queue time, a callback without `verify_output` — it is a
**Critical** finding.

> **The bare callback account is the intended pattern, not the bug.** Do not report
> "callback has unchecked accounts" on its own. Report it only when the queue-time
> binding for that account is missing or weak. Confirm the queue side first.

## `verify_output` — the authenticity gate

```rust
let out = match output.verify_output(&ctx.accounts.cluster_account,
                                      &ctx.accounts.computation_account) {
    Ok(o) => o,
    Err(_) => { /* clear locks; */ return Ok(()); }
};
```

- **Missing entirely** → anyone who can invoke the callback can supply arbitrary
  output → Critical.
- **Wrong accounts passed** → verification against the wrong cluster/computation;
  confirm the exact `cluster_account` / `computation_account` are the Arcium-pinned
  ones (by `address = derive_*`), not user-supplied.

## Three-way ordering (check 4) in one diagram

```
queue handler:        callback_ix call:            callback struct:
CallbackAccount[0] →  &[ position_cb,        →     pub position: ...
CallbackAccount[1] →     user_cb,            →     pub user: ...
CallbackAccount[2] →     vault_cb ]          →     pub market_vault: ...
```

All three columns must be the same order. Arcium fills struct fields positionally
from the array. A swap binds the wrong pubkey to the wrong field with no error.

## Abort-path unwind (check 5)

The callback fires even when the MPC aborts. The only safe error shape clears every
lock set at queue time and returns `Ok` so the unlock commits:

```rust
Err(_) => {
    market.computation_pending = false;     // per-market serialization lock
    position.claim_in_progress = false;     // per-position replay lock
    return Ok(());                          // commit the unlock; do NOT return Err
}
```

Returning `Err` reverts the tx, the unlock never commits, and the account is frozen
forever. A bare `?` on `verify_output` is this bug.

## Audit routine for a callback

1. Does it call `verify_output` against Arcium-pinned cluster/computation accounts?
2. For each `mut` value-bearing account: is its queue-time twin constrained + signer-gated?
3. Do the three ordering lists agree?
4. Does the `Err` arm clear all locks and return `Ok`?
5. Do fund transfers preserve the rent floor and cap at solvency (check 9)?
