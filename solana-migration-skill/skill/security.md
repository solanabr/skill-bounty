# Migration Security

> **Load this file when**: The user asks about upgrade safety, upgrade authority, Squads multisig setup, pre-flight checks, or common migration vulnerabilities.

---

## 1. Upgrade Authority Security Spectrum

Your upgrade authority is the single most important security decision for a Solana program. Treat it like a root key.

| Setup | Risk Level | Use Case |
|---|---|---|
| 🔴 Hot wallet (server keypair) | Critical | Never on mainnet |
| 🟠 Developer laptop keypair | High | Devnet only |
| 🟡 Hardware wallet (Ledger) | Medium | Minimum viable for mainnet |
| 🟢 Squads v4 (2/3 or 3/5 multisig) | Low | Standard for production |
| 🟢 Squads + timelock | Very Low | Recommended for DeFi protocols |
| 🟢 DAO governance | Very Low | Fully decentralized protocols |
| ⬛ Upgrade authority burned | None | Immutable programs only |

---

## 2. Squads Protocol v4 Setup

### Step 1: Create a Squads multisig

Via Squads UI ([app.squads.so](https://app.squads.so)):

1. Connect your wallet
2. Click "Create Multisig"
3. Add member addresses (include hardware wallet addresses of all key holders)
4. Set threshold (recommend: `ceil(members / 2) + 1`, e.g., 3/5)
5. Note your **Multisig PDA** and **Vault PDA** addresses

Via CLI:

```bash
# Install Squads CLI
npm install -g @sqds/cli

# Create multisig
squads multisig create \
  --threshold 3 \
  --members <ADDR1>,<ADDR2>,<ADDR3>,<ADDR4>,<ADDR5>
```

### Step 2: Transfer upgrade authority to Squads vault

```bash
# Get your vault address from Squads UI → Settings → Vault
VAULT=<SQUADS_VAULT_ADDRESS>
PROGRAM=<YOUR_PROGRAM_ID>

# Transfer upgrade authority
solana program set-upgrade-authority $PROGRAM \
  --new-upgrade-authority $VAULT \
  --keypair ~/.config/solana/id.json

# Verify
solana program show $PROGRAM | grep Authority
# Should show: Authority: <VAULT_ADDRESS>
```

### Step 3: Verify the transfer

```bash
solana program show <PROGRAM_ID>
# Confirm:
# Authority: <VAULT_ADDRESS>   ← Squads vault, NOT your personal keypair
```

---

## 3. Pre-Flight Security Checklist

Run through every item before executing any mainnet upgrade:

### Code Review
- [ ] **IDL diff reviewed** — every changed account type analyzed ([idl-analysis.md](idl-analysis.md))
- [ ] **No struct renames** unless discriminator migration is explicitly planned
- [ ] **New fields appended** to end of structs — no field reordering
- [ ] **`realloc::zero = false`** confirmed for all instructions touching migrated accounts
- [ ] **Migration guard in every instruction** that may encounter old-version accounts
- [ ] **Error code for `AlreadyMigrated`** defined and handled
- [ ] **`checked_add` / `checked_sub`** used for all arithmetic on new fields

### Testing
- [ ] **Localnet full migration test** passed (LiteSVM or `anchor test`)
- [ ] **Devnet migration completed** on a realistic account set
- [ ] **Rollback procedure tested** on devnet — confirmed old program works on un-migrated accounts
- [ ] **Edge cases tested**: empty accounts, max-size accounts, already-migrated accounts

### Deployment
- [ ] **Upgrade authority is Squads multisig** — not a hot wallet
- [ ] **All multisig members confirmed online** and ready to approve
- [ ] **Buffer account written** and hash verified before upgrade vote
- [ ] **Migration script dry run** reviewed and account count confirmed
- [ ] **SOL balance** sufficient for payer to cover all realloc rent deltas
- [ ] **Monitoring dashboard** ready (Helius webhooks / custom alerting)
- [ ] **Discord/Telegram incident channel** open with team

---

## 4. Common Vulnerabilities

### 4.1 `realloc` Front-Running

**Scenario**: Your migration script sends transactions to migrate 50k accounts. A bot front-runs each transaction with an identical call, causing a double-realloc.

**Impact**: The program's `realloc` constraint checks for `version == 0`. If the bot's call succeeds first, the account is now at `version = 1` with a larger size. Your script's call then fails with `AlreadyMigrated` — which is fine. But if you didn't add the idempotency guard, a double-realloc with `zero = false` on an already-correct account panics.

**Fix**: Always include the version guard:
```rust
constraint = user_state.version == 0 @ ErrorCode::AlreadyMigrated,
```

### 4.2 Discriminator Collision After Struct Rename

**Scenario**: You rename `UserState` to `UserProfile`. The new discriminator is different. The existing 100k on-chain accounts still have the old discriminator. The new program can't deserialize them — they appear as unknown accounts.

**Impact**: All existing user accounts become inaccessible. Total loss of user data/funds.

**Fix**: Use Anchor 0.31's `#[account(discriminator = [...])]` override to preserve the old discriminator:
```rust
#[account(discriminator = [113, 231, 175, 12, 29, 89, 200, 4])] // old UserState discriminator
pub struct UserProfile { ... }
```

Or perform an explicit discriminator migration.

### 4.3 Field Reordering / Insertion

**Scenario**: Developer inserts a new field in the middle of a struct:

```rust
// BEFORE (v1 on-chain)
pub struct UserState { pub owner: Pubkey, pub balance: u64, pub bump: u8 }

// AFTER (v2 — WRONG insertion position!)
pub struct UserState { pub owner: Pubkey, pub new_field: u64, pub balance: u64, pub bump: u8 }
```

**Impact**: `balance` is now at a different byte offset. Deserialization reads `new_field`'s bytes as `balance` — every user's balance is corrupted.

**Fix**: Always append new fields at the END of the struct.

### 4.4 Insufficient Rent for `realloc`

**Scenario**: Migration script is running, payer wallet runs out of SOL mid-batch.

**Impact**: All remaining accounts fail to migrate. Program now has a mix of v0 and v1 accounts. Lazy migration handles this naturally; eager migration leaves a partially migrated state.

**Fix**:
- Estimate total cost before running: `num_accounts × size_delta × 6960 lamports`
- Check payer balance at script start
- Use a dedicated migration wallet with pre-funded SOL

### 4.5 Deploying Migration Script Before Program

**Scenario**: Team runs the TypeScript migration script before deploying the new program. The script calls `migrateUserState()` which doesn't exist in the current deployed program.

**Impact**: All calls fail with `InvalidInstructionData`. No data corruption, but accounts are not migrated, and the failure may cause panic in the script.

**Fix**: Always deploy the new program binary FIRST, then run migration scripts. See [deployment.md](deployment.md).

---

## 5. Emergency Downgrade Procedure

If the new program is catastrophically broken and must be reverted:

```bash
# Step 1: Immediately communicate to users (Discord, Twitter)
#         "We've detected an issue. Pausing the protocol. Investigating."

# Step 2: Do NOT burn the upgrade authority in a panic

# Step 3: Write old program to buffer
solana program write-buffer ./target/deploy/my_program_v1_backup.so

# Step 4: If using Squads, create emergency downgrade proposal
#         (All members should be briefed to approve immediately)

# Step 5: Execute downgrade
solana program upgrade <OLD_BUFFER> <PROGRAM_ID>

# Step 6: Verify
solana program show <PROGRAM_ID>
# Confirm data hash matches old backup

# Step 7: Assess data state
# - Eager migration: if accounts were already migrated, old program may
#   not recognize new layout. This is the worst-case scenario.
# - Lazy migration: unmigrated accounts still on v0 — old program works fine.
#   Migrated accounts (already at v1) may be inaccessible until new program redeploys.
```

---

## 6. Timelock Consideration for DeFi

For DeFi protocols managing significant TVL, add a timelock to upgrade authority changes:

```bash
# Squads supports native timelocks
# Set a 24–72 hour timelock on upgrade transactions
# This gives users time to exit positions if they object to the upgrade
```

This is not required by the bounty skill but should be mentioned to protocol teams with TVL > $1M.

> **See also**: [deployment.md](deployment.md) for the full Squads v4 upgrade flow, [testing.md](testing.md) for pre-flight test requirements.
