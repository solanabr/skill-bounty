---
title: On-Chain Transparency & Disclosure
description: Encoding protocol parameters, fee structures, and privileged roles directly in on-chain account state so users can verify without trusting docs.
---

# On-Chain Transparency & Disclosure

## Core Principle

Off-chain documentation can be changed without notice. On-chain account state cannot. Anything a user should know about how your protocol works — fees, recipients, admin keys, upgrade authority — should be readable directly from the chain.

---

## Pattern 1: Protocol Config Account

Encode all key parameters in a single, publicly readable config account.

```rust
#[account]
pub struct ProtocolConfig {
    // Economics
    pub protocol_fee_bps: u16,           // e.g. 30 = 0.3%
    pub fee_recipient: Pubkey,           // where fees actually go — not a hardcoded const
    pub max_withdrawal_fee_bps: u16,     // hard cap, enforced in withdraw instruction

    // Governance
    pub admin: Pubkey,                   // current admin / governance PDA
    pub upgrade_authority: Pubkey,       // Pubkey::default() if program is frozen
    pub timelock_seconds: i64,           // how long admin actions are timelocked

    // State
    pub is_paused: bool,
    pub pause_expiry: i64,

    // Versioning
    pub version: u8,
    pub bump: u8,
}

// Seeds: [b"config"] — predictable address, discoverable by anyone
// Make this account readable in your SDK:
//
// async function getProtocolConfig(connection: Connection): Promise<ProtocolConfig> {
//   const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID);
//   const account = await program.account.protocolConfig.fetch(configPda);
//   return account;
// }
```

---

## Pattern 2: Event Emission for All Privileged Actions

Every state change that affects user funds or protocol parameters should emit an on-chain event. This creates an immutable, indexed audit trail.

```rust
#[event]
pub struct AdminActionQueued {
    pub action_type: u8,
    pub queued_at: i64,
    pub executable_after: i64,
    pub queued_by: Pubkey,
}

#[event]
pub struct AdminActionExecuted {
    pub action_type: u8,
    pub executed_at: i64,
    pub executed_by: Pubkey,
}

#[event]
pub struct FeeRecipientChanged {
    pub old_recipient: Pubkey,
    pub new_recipient: Pubkey,
    pub changed_at: i64,
}

#[event]
pub struct FeeUpdated {
    pub old_fee_bps: u16,
    pub new_fee_bps: u16,
    pub updated_at: i64,
}

#[event]
pub struct ProtocolPaused {
    pub paused_at: i64,
    pub expires_at: i64,
}

#[event]
pub struct ProtocolUnpaused {
    pub unpaused_at: i64,
}

#[event]
pub struct UpgradeAuthorityTransferred {
    pub old_authority: Pubkey,
    pub new_authority: Pubkey,     // Pubkey::default() = frozen
    pub transferred_at: i64,
}

// Emit events in every instruction that changes protocol state
pub fn update_fee_recipient(
    ctx: Context<UpdateFeeRecipient>,
    new_recipient: Pubkey,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    let old_recipient = config.fee_recipient;

    config.fee_recipient = new_recipient;

    emit!(FeeRecipientChanged {
        old_recipient,
        new_recipient,
        changed_at: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
```

---

## Pattern 3: Verifiable Token Allocation

Make token distribution auditable on-chain at launch.

```rust
// Emit at launch to create an immutable record of the allocation
#[event]
pub struct TokenAllocationRecord {
    pub category: TokenAllocationCategory,   // Team, Investor, Treasury, Community, etc.
    pub beneficiary: Pubkey,
    pub total_amount: u64,
    pub vesting_account: Pubkey,             // points to the on-chain vesting schedule
    pub recorded_at: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub enum TokenAllocationCategory {
    Team,
    Investor,
    Treasury,
    Community,
    Ecosystem,
    Airdrop,
}
```

---

## README Disclosure Template

Your GitHub README should include this section before launch:

```markdown
## Protocol Transparency

### On-Chain Verifiable Parameters
All protocol parameters are stored in the ProtocolConfig account at:
`<CONFIG_PDA_ADDRESS>`

Readable with:
\`\`\`bash
solana account <CONFIG_PDA_ADDRESS> --output json
\`\`\`

| Parameter | Value | Verifiable |
|-----------|-------|-----------|
| Protocol fee | 0.30% | On-chain |
| Fee recipient | `<PUBKEY>` | On-chain |
| Admin authority | `<MULTISIG_PUBKEY>` | On-chain |
| Upgrade authority | Frozen / `<MULTISIG_PUBKEY>` | On-chain |
| Withdrawal fee cap | 0.5% | Hard-coded in program |

### Security Audit
- Auditor: [Name]
- Report: [Link]
- Audited commit: `<GIT_COMMIT_HASH>`
- Deployed program ID: `<PROGRAM_ID>`
- Deployed bytecode SHA256: `<HASH>`

Verify yourself:
\`\`\`bash
solana program dump <PROGRAM_ID> deployed.so && sha256sum deployed.so
\`\`\`

### Token Allocation
All team and investor allocations are in on-chain vesting contracts.
Verify any address: `[b"vesting", mint, beneficiary]` PDA on program `<PROGRAM_ID>`.

### Privileged Roles
| Role | Address | Controls |
|------|---------|---------|
| Admin | `<SQUADS_VAULT>` | Fee updates, pause |
| Upgrade authority | Frozen | Program changes |
```

---

## Checklist

- [ ] ProtocolConfig account encodes all key parameters on-chain with predictable address
- [ ] Fee recipient is a Pubkey stored on-chain, not a hardcoded constant
- [ ] Events emitted for every privileged state change
- [ ] README includes on-chain addresses for all key accounts and how to verify them
- [ ] Audit report links to specific git commit and deployed bytecode hash
- [ ] Token allocation categories and vesting accounts are discoverable on-chain
- [ ] SDK provides a `getProtocolConfig()` function for easy third-party verification
