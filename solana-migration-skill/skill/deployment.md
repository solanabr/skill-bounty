# Deployment Orchestration

> **Load this file when**: The user is ready to deploy an upgraded program, asks about `solana program deploy`, asks about buffer accounts, asks about sequencing deploy vs migration, or needs a rollback plan.

---

## 1. The Golden Rule: Deploy Order

**Program code MUST be deployed BEFORE running migration scripts.**

```
Step 1: Deploy new program (buffer → upgrade)
Step 2: Verify program hash on-chain
Step 3: Run migration script (if eager) OR let users interact (if lazy)
```

Reversing this order means your migration script calls an instruction that doesn't exist yet — the transaction will fail with `InvalidInstructionData` or similar, but you've already started the process.

---

## 2. Full Deployment Flow

### Prerequisites

```bash
# Verify your toolchain
anchor --version          # Should be 0.31.x
solana --version          # Should be 1.18+
solana config get         # Verify correct cluster + keypair
solana balance            # Ensure enough SOL for buffer + fees
```

### Step 1: Build (verifiable)

```bash
# Standard build
anchor build

# Verifiable build (recommended for public programs — enables on-chain verification)
anchor build --verifiable
```

The `.so` file is at `./target/deploy/my_program.so`

### Step 2: Write to buffer account

Use a buffer account to stage the new bytecode without touching the live program. This minimizes downtime — the program stays live while the buffer is being written.

```bash
# Write new bytecode to a buffer account
# This can take several minutes for large programs
solana program write-buffer ./target/deploy/my_program.so

# Output:
# Buffer: <BUFFER_ADDRESS>

# Save the buffer address
BUFFER=<BUFFER_ADDRESS>
```

### Step 3: Transfer buffer authority to multisig (if using Squads)

If your upgrade authority is a Squads v4 multisig, transfer buffer authority before the upgrade vote:

```bash
# Transfer buffer authority to Squads multisig vault
solana program set-buffer-authority $BUFFER \
  --new-buffer-authority <SQUADS_VAULT_ADDRESS>
```

> The Squads vault address is your multisig's vault PDA, found in the Squads UI under "Settings → Vault".

### Step 4a: Upgrade (single keypair authority)

If upgrade authority is a plain keypair (devnet / not recommended for mainnet):

```bash
solana program upgrade $BUFFER <PROGRAM_ID> \
  --keypair ~/.config/solana/id.json \
  --url mainnet-beta
```

### Step 4b: Upgrade via Squads v4 multisig (mainnet)

**Option 1: Squads UI** (recommended for manual multi-person approval)

1. Go to [app.squads.so](https://app.squads.so)
2. Select your multisig
3. Create a new transaction: "Program Upgrade"
4. Paste `<PROGRAM_ID>` and `<BUFFER_ADDRESS>`
5. Share link with co-signers
6. After threshold signatures → Execute

**Option 2: Squads SDK** (programmatic, for CI/CD)

```typescript
import * as multisig from "@sqds/multisig";
import { Connection, PublicKey, Keypair } from "@solana/web3.js";

const connection  = new Connection("https://api.mainnet-beta.solana.com");
const multisigPda = new PublicKey("<YOUR_SQUADS_MULTISIG_PDA>");
const programId   = new PublicKey("<PROGRAM_ID>");
const buffer      = new PublicKey("<BUFFER_ADDRESS>");

// Create upgrade transaction proposal
const tx = await multisig.instructions.vaultTransactionCreate({
  connection,
  multisigPda,
  transactionIndex: await multisig.accounts.Multisig
    .fromAccountAddress(connection, multisigPda)
    .then(m => BigInt(m.transactionIndex) + 1n),
  creator: payerKeypair.publicKey,
  vaultIndex: 0,
  ephemeralSigners: 0,
  transactionMessage: buildUpgradeMessage(programId, buffer),
});
```

### Step 5: Verify the upgrade

```bash
# Check program data hash
solana program show <PROGRAM_ID>

# Output includes:
# ProgramID: <PROGRAM_ID>
# Owner: BPFLoaderUpgradeab1e11111111111111111111111
# ProgramdataAddress: <DATA_ADDRESS>
# Authority: <SQUADS_VAULT_ADDRESS>  ← should be multisig
# Last Deployed In Slot: <SLOT>
# Data Length: <BYTES>

# Verify the hash matches your build
solana program dump <PROGRAM_ID> /tmp/deployed.so
sha256sum /tmp/deployed.so
sha256sum ./target/deploy/my_program.so
# These should match
```

---

## 3. Close Unused Buffer Accounts

Buffer accounts are rent-exempt and cost ~0.003–0.01 SOL. Always close them after a successful upgrade to reclaim rent:

```bash
# Close a specific buffer
solana program close $BUFFER --bypass-warning

# Close ALL your buffer accounts (careful — this is irreversible)
solana program close --buffers

# List your buffer accounts first
solana program show --buffers
```

---

## 4. Migration Script Execution (After Deploy)

```bash
# 1. Run dry run first
DRY_RUN=true RPC_URL="$MAINNET_RPC" npx ts-node scripts/migrate.ts

# 2. Review the output carefully:
#    - How many accounts will be migrated?
#    - What is the estimated SOL cost?
#    - Are the account pubkeys what you expect?

# 3. Run the real migration
RPC_URL="$MAINNET_RPC" npx ts-node scripts/migrate.ts

# 4. Verify post-migration (sample a few accounts)
RPC_URL="$MAINNET_RPC" npx ts-node scripts/verify-migration.ts
```

---

## 5. Rollback Strategy

### When rollback is needed
- New program panics on mainnet with live user traffic
- Migration script caused unintended state changes
- Unexpected instruction routing failure

### How to rollback

As long as the **upgrade authority is unchanged** and you have the **old `.so` file**, you can redeploy the old bytecode:

```bash
# Write old bytecode to a new buffer
solana program write-buffer ./target/deploy/my_program_v1.so

# Upgrade back to old version
solana program upgrade <OLD_BUFFER> <PROGRAM_ID>
```

> ⚠️ **Limitation**: If you've already run an eager migration script that reallocated accounts, rolling back the program does NOT undo the account layout changes. The old program will not recognize the new layout. This is why testing on devnet is non-negotiable.

### Lazy migration rollback
- Lazy migration is naturally more rollback-friendly
- Accounts that haven't interacted yet are still v0 — they're fine with the old program
- Accounts already migrated to v1 will have a different layout — old program won't recognize them

---

## 6. Verifiable Build Verification

For public programs, verify your deployment matches the source:

```bash
# Using Ellipsis Labs' verifier (or OtterSec)
anchor verify <PROGRAM_ID> \
  --provider.cluster mainnet \
  --docker-image ellipsis-labs/anchor-verifiable-build:latest
```

This allows anyone to independently verify that the deployed binary matches the open-source code.

---

## 7. Deployment Checklist

- [ ] `anchor build` succeeds with no warnings
- [ ] `anchor test` passes on localnet
- [ ] Tested on devnet with realistic account set
- [ ] Buffer written: `solana program write-buffer`
- [ ] Buffer authority transferred to multisig (if applicable)
- [ ] Upgrade approved by required signers (Squads)
- [ ] Post-upgrade hash verified: `sha256sum` matches build
- [ ] Migration script dry run reviewed
- [ ] Migration script executed and verified
- [ ] Old buffer accounts closed
- [ ] Monitoring alerts active for program errors post-upgrade

> **See also**: [security.md](security.md) for upgrade authority setup, [testing.md](testing.md) for pre-deploy testing, [eager-migration.md](eager-migration.md) for the migration script.
