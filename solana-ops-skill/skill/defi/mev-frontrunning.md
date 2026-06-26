---
title: MEV, Front-Running & User Protection
description: On-chain slippage enforcement, commit-reveal patterns, and disclosure requirements to protect users from sandwich attacks and predatory MEV.
---

# MEV, Front-Running & User Protection

## Core Risk

Without slippage protection or disclosed MEV surface, users are silently sandwiched on swaps and order fills. Most users cannot assess this risk without explicit developer disclosure — making it both a technical and an ethical issue.

---

## How a Sandwich Attack Works

```
1. Bot monitors mempool for user's pending swap (e.g. 100 USDC → SOL)
2. Bot front-runs: buys SOL before user, pushing price up
3. User's swap executes at the worse price (user receives less SOL)
4. Bot back-runs: sells SOL immediately into user's price impact
5. Bot profits; user loses 0.5–5% with no explanation
```

---

## Pattern 1: On-Chain Slippage Enforcement

This is non-negotiable. If your swap instruction doesn't enforce a minimum output on-chain, users are completely unprotected.

```rust
pub fn swap(
    ctx: Context<Swap>,
    amount_in: u64,
    min_amount_out: u64, // user-specified, enforced on-chain
) -> Result<()> {
    require!(amount_in > 0, ErrorCode::ZeroAmount);
    require!(min_amount_out > 0, ErrorCode::ZeroMinOutput); // prevent accidental 0-slippage

    let amount_out = calculate_output(
        amount_in,
        ctx.accounts.pool.reserve_a,
        ctx.accounts.pool.reserve_b,
        ctx.accounts.pool.fee_bps,
    )?;

    // Hard rejection — no silent partial fills
    require!(
        amount_out >= min_amount_out,
        ErrorCode::SlippageExceeded
    );

    // proceed with transfer...

    emit!(SwapExecuted {
        user: ctx.accounts.user.key(),
        amount_in,
        amount_out,
        min_amount_out,
        slot: Clock::get()?.slot,
    });

    Ok(())
}
```

---

## Pattern 2: Commit-Reveal for Sensitive Operations

Use commit-reveal to prevent front-running on liquidations, auctions, and other MEV-sensitive operations. The commitment hides the action until after the MEV window has passed.

```rust
pub const REVEAL_DELAY_SLOTS: u64 = 2; // ~800ms on Solana

#[account]
pub struct Commitment {
    pub committer: Pubkey,
    pub hash: [u8; 32],       // hash(action || nonce)
    pub slot: u64,
    pub used: bool,
    pub bump: u8,
}

// Phase 1: Submit commitment (action is hidden)
pub fn commit(
    ctx: Context<Commit>,
    commitment_hash: [u8; 32],
) -> Result<()> {
    let record = &mut ctx.accounts.commitment;
    record.committer = ctx.accounts.committer.key();
    record.hash = commitment_hash;
    record.slot = Clock::get()?.slot;
    record.used = false;
    Ok(())
}

// Phase 2: Reveal and execute (after delay, action is now final)
pub fn reveal_and_liquidate(
    ctx: Context<RevealLiquidate>,
    target: Pubkey,
    nonce: u64,
) -> Result<()> {
    let record = &ctx.accounts.commitment;
    let current_slot = Clock::get()?.slot;

    require!(!record.used, ErrorCode::CommitmentAlreadyUsed);
    require!(
        current_slot >= record.slot + REVEAL_DELAY_SLOTS,
        ErrorCode::RevealTooEarly
    );

    // Verify reveal matches commitment
    let expected_hash = hash_liquidation_action(target, nonce);
    require!(record.hash == expected_hash, ErrorCode::CommitmentMismatch);

    // Mark commitment as used before executing (reentrancy defense)
    ctx.accounts.commitment.used = true;

    // Now execute the liquidation...

    Ok(())
}

// Client-side helper (TypeScript SDK):
// function buildCommitmentHash(target: PublicKey, nonce: BN): Uint8Array {
//   return sha256(Buffer.concat([target.toBytes(), nonce.toArrayLike(Buffer, 'le', 8)]));
// }
```

---

## Pattern 3: Deadline Enforcement

Prevent transactions from being held and executed at a later, less favorable time.

```rust
pub fn swap_with_deadline(
    ctx: Context<Swap>,
    amount_in: u64,
    min_amount_out: u64,
    deadline: i64,       // unix timestamp after which tx should be rejected
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(now <= deadline, ErrorCode::TransactionExpired);

    // proceed with swap...
    Ok(())
}
```

---

## Disclosure Requirements

Even with technical protections, document the following in your README/docs:

```markdown
## MEV & Front-Running Disclosure

**Slippage protection**: All swap instructions enforce on-chain minimum output.
Users set slippage tolerance in the UI; transactions revert if output falls below minimum.

**MEV exposure**: Swaps on [ProtocolName] are subject to sandwich attacks
from Jito bundle searchers. To minimize exposure:
- Use tighter slippage settings for large orders
- Consider using Jito-protected RPC endpoints for large trades

**Liquidations**: Liquidations use a commit-reveal scheme with a 2-slot delay
to reduce front-running. Liquidators must commit before revealing the target.

**Protocol fees**: 0.30% of swap value goes to [address]. This address is
stored in the on-chain ProtocolConfig account and requires governance to change.

**Keeper bots**: Our keeper infrastructure uses priority fees but does NOT
extract sandwich MEV against users.
```

---

## Checklist

- [ ] All swap instructions enforce on-chain slippage limits (`min_amount_out > 0`)
- [ ] Slippage of 0 is rejected or requires explicit acknowledgment
- [ ] Liquidations and auctions use commit-reveal or equivalent MEV protection
- [ ] Transaction deadlines enforced on-chain for time-sensitive operations
- [ ] Protocol fee destinations are on-chain and require governance to change
- [ ] MEV exposure and mitigation documented in protocol docs
- [ ] Keeper bot behavior disclosed (priority fees, MEV extraction policy)
