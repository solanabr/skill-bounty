# Compliance Gating: Allowlist, Freeze, Clawback, Screening

This is the heart of a compliant RWA: enforcing *who* can hold and transfer, at the protocol level, without putting PII on-chain. Four mechanisms compose into a complete control surface.

| Control | Mechanism | Enforced by |
|---------|-----------|-------------|
| Only approved wallets can transfer | **Transfer Hook** → allowlist check | Your hook program, on every transfer |
| Wallet must be approved before holding | **Default Account State = Frozen** + thaw | Freeze authority (transfer agent) |
| Issuer can reverse / redeem / correct | **Permanent Delegate** | Fixed delegate authority |
| Sanctions / jurisdiction exclusion | Off-chain screening → allowlist updates | Compliance pipeline (off-chain) |

> **PII rule**: on-chain you store only the boolean fact "this wallet is permitted." Names, documents, accreditation evidence, and jurisdiction live off-chain with the transfer agent / registrar, keyed by wallet. The chain proves *that* a wallet is approved, never *why*.

---

## 1. Transfer Hook allowlist (the core control)

A transfer hook is a program implementing the **SPL Transfer Hook interface**. Token-2022 invokes its `Execute` instruction on every transfer of the mint; if it errors, the transfer reverts. The standard RWA pattern: gate on an **allowlist** the issuer/transfer-agent controls.

### Design

- An on-chain **registry**: one PDA per allowlisted wallet (`seeds = ["allow", mint, wallet]`), or a single packed allowlist account for small sets. Per-wallet PDAs scale and are cheap to add/remove.
- The hook's `Execute` checks that **both** source owner and destination owner have an allow-PDA (and optionally a not-expired status). No PDA → abort.
- The hook publishes its **extra account metas** via the `ExtraAccountMetaList` PDA so clients can resolve the accounts a transfer must include.
- Allowlist writes (`add`/`remove`) are gated to the transfer-agent authority (ideally a multisig).

### Reference (Anchor sketch — delegate full scaffolding to `solana-dev → programs-anchor.md`)

```rust
use anchor_lang::prelude::*;
use spl_transfer_hook_interface::error::TransferHookError;

#[account]
pub struct AllowEntry {
    pub wallet: Pubkey,
    pub status: u8,      // 0 = revoked, 1 = active
    pub expires_at: i64, // 0 = never; else unix seconds (re-KYC cadence)
}

// Invoked by Token-2022 on every transfer. Accounts (after the 4 standard
// transfer accounts) are resolved from the mint's ExtraAccountMetaList PDA.
pub fn execute(ctx: Context<Execute>, _amount: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    for entry in [&ctx.accounts.source_allow, &ctx.accounts.dest_allow] {
        require!(entry.status == 1, TransferHookError::ProgramCalledOutsideOfTransfer);
        require!(entry.expires_at == 0 || entry.expires_at > now,
                 TransferHookError::ProgramCalledOutsideOfTransfer);
    }
    Ok(())
}
```

> Use the real `spl-transfer-hook-interface` error/return conventions and the `ExtraAccountMetaList` helpers from the interface crate; the core skill's Anchor patterns cover account validation, PDA derivation, and CU budgeting. Keep the hook **minimal and CU-cheap** — it runs on every transfer, including inside distributions.

### Client side — you MUST use the hook-aware transfer

```typescript
import { createTransferCheckedWithTransferHookInstruction } from "@solana/spl-token";

// Resolves the hook's extra account metas automatically. A plain
// createTransferCheckedInstruction will fail on a hooked mint.
const ix = await createTransferCheckedWithTransferHookInstruction(
  connection, sourceAta, mint, destAta, owner, amount, decimals, [], "confirmed",
  TOKEN_2022_PROGRAM_ID,
);
```

This single fact — hooked mints need the hook-aware transfer with resolved extra metas — is the most common integration bug for RWA distributions.

---

## 2. Approve-to-hold onboarding (Default-Frozen)

With `DefaultAccountState = Frozen` (see [token-2022-rwa.md](token-2022-rwa.md)), the lifecycle is:

```
create ATA (frozen) ──> off-chain KYC ──> add allow-PDA ──> thaw ATA ──> can hold/transfer
                                  on sanction/offboard ──> freeze ATA + revoke allow-PDA
```

```typescript
import { createThawAccountInstruction, createFreezeAccountInstruction,
         TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";

// Approve: thaw after KYC + allowlist add (freezeAuthority = transfer agent / multisig)
const thaw = createThawAccountInstruction(ata, mint, freezeAuthority, [], TOKEN_2022_PROGRAM_ID);

// Sanction / offboard: freeze (and remove the allow-PDA in the same flow)
const freeze = createFreezeAccountInstruction(ata, mint, freezeAuthority, [], TOKEN_2022_PROGRAM_ID);
```

Belt-and-suspenders: Default-Frozen blocks holding *and* the transfer hook blocks moving. A frozen account can't transfer even if the allowlist is briefly stale, and a thawed-but-removed account is still blocked by the hook. Defense in depth is appropriate for regulated value.

---

## 3. Clawback / forced transfer (Permanent Delegate)

The permanent delegate can move or burn tokens from any account of the mint, bypassing the holder. Reserve it for: court orders, redemptions, lost-key recovery, and error correction. **Disclose it** — investors must know the issuer can do this.

```typescript
import { createTransferCheckedWithTransferHookInstruction,
         createBurnCheckedInstruction, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";

// Forced transfer signed by the permanent delegate (NOT the holder).
// Still subject to the transfer hook — destination must be allowlisted.
const clawback = await createTransferCheckedWithTransferHookInstruction(
  connection, holderAta, mint, issuerAta, permanentDelegate /* signer */,
  amount, decimals, [], "confirmed", TOKEN_2022_PROGRAM_ID,
);
```

Operational guardrails:
- Permanent delegate authority should be a **Squads multisig**, never a single key. See [treasury-pda.md](treasury-pda.md).
- Log every clawback with an on-chain memo receipt (reason code + off-chain case reference). See [receipts-audit.md](receipts-audit.md).
- A forced transfer still runs the hook — the destination (usually a redemption/escrow account) must itself be allowlisted.

---

## 4. Sanctions / jurisdiction screening (off-chain → allowlist)

Screening is an **off-chain pipeline** whose only on-chain effect is allowlist mutation:

1. On wallet onboarding and on a schedule, run the wallet + the verified identity against sanctions lists (OFAC SDN, EU, UN) and your jurisdiction policy.
2. Pass → add/refresh the allow-PDA with an `expires_at` matching your re-screening cadence (the hook auto-revokes on expiry — fail-safe).
3. Hit/blocklist → never add, or revoke + freeze if already holding.

Keep the *evidence* (which list, when, by whom) in the transfer-agent system of record, not on-chain. The `expires_at` field turns "did we re-screen?" from a manual chore into a protocol-enforced gate: an un-refreshed wallet stops being able to transfer automatically.

---

## Anti-patterns

- ❌ Hard-coding allowed addresses in the hook program — every change needs a redeploy. Use a registry account/PDA.
- ❌ Putting names/IDs/jurisdiction on-chain "for transparency." It's a privacy and regulatory liability.
- ❌ A plain `transferChecked` to a hooked mint — it aborts; use the hook-aware variant.
- ❌ A single hot key as freeze or permanent-delegate authority — that key *is* the asset's control. Multisig it.
- ❌ Relying only on the allowlist while leaving accounts thawed — combine with Default-Frozen for defense in depth.

## Resources
- Transfer Hook interface: https://github.com/solana-program/transfer-hook
- Transfer Hook guide: https://solana.com/developers/guides/token-extensions/transfer-hook
- OFAC SDN list (screening source): https://sanctionslist.ofac.treas.gov/
- See also [legal-compliance.md](legal-compliance.md) for which controls map to which regulatory requirement.
