# Eager (Batch) Migration

> **Load this file when**: The user needs to migrate all existing accounts in bulk — typically for programs with fewer than ~500k accounts, or when immediate migration is required (e.g., a security fix or breaking protocol change).

---

## 1. When to Use Eager Migration

| Scenario | Eager | Lazy |
|---|---|---|
| Account count < 100k | ✅ Preferred | OK |
| Account count > 500k | ⚠️ Expensive | ✅ Preferred |
| Immediate safety fix needed | ✅ Required | ❌ Too slow |
| New fields must be populated ASAP | ✅ Preferred | ❌ Unavailable until user interacts |
| User pays own realloc rent | ❌ Not possible | ✅ Natural |
| You can fund migration cost | ✅ Yes | N/A |

---

## 2. Required: The `migrate` Instruction

Before writing the TypeScript script, the **new program must have a `migrate` instruction** that does the actual `realloc` and data update on-chain. The TypeScript script just calls it for each account.

### Anchor Program: `migrate` instruction

```rust
use anchor_lang::prelude::*;

declare_id!("YOUR_PROGRAM_ID");

// ── New account layout ────────────────────────────────────────────────────────
#[account]
pub struct UserState {
    pub owner: Pubkey,       // 32 — unchanged
    pub balance: u64,        // 8  — unchanged
    pub last_active: i64,    // 8  — NEW FIELD
    pub tier: u8,            // 1  — NEW FIELD
    pub version: u8,         // 1  — migration version marker
    pub bump: u8,            // 1  — unchanged
}

impl UserState {
    pub const SPACE: usize = 8 + 32 + 8 + 8 + 1 + 1 + 1; // = 59 bytes
}

// ── Migration instruction ─────────────────────────────────────────────────────
#[derive(Accounts)]
pub struct MigrateUserState<'info> {
    #[account(
        mut,
        // Anchor 0.31 realloc constraint: resize the account
        realloc = UserState::SPACE,
        realloc::payer = payer,
        realloc::zero = false,  // false = preserve existing data
        // Verify it's the right account type
        constraint = user_state.version == 0 @ ErrorCode::AlreadyMigrated,
    )]
    pub user_state: Account<'info, UserState>,

    #[account(mut)]
    pub payer: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn migrate_user_state(ctx: Context<MigrateUserState>) -> Result<()> {
    let state = &mut ctx.accounts.user_state;

    // Initialize new fields with safe defaults
    state.last_active = Clock::get()?.unix_timestamp;
    state.tier = 0;
    state.version = 1; // Mark as migrated — idempotency guard

    Ok(())
}

#[error_code]
pub enum ErrorCode {
    #[msg("Account has already been migrated to the current version.")]
    AlreadyMigrated,
}
```

> **Key detail**: `realloc::zero = false` preserves existing data bytes. `realloc::zero = true` would zero out ALL data, destroying the owner, balance, etc.

---

## 3. Full TypeScript Migration Script

```typescript
import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { Program, AnchorProvider, Wallet, BN } from "@coral-xyz/anchor";
import { createHash } from "crypto";
import fs from "fs";

// ── Config ────────────────────────────────────────────────────────────────────
const PROGRAM_ID = new PublicKey("YOUR_PROGRAM_ID");
const RPC_URL    = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const BATCH_SIZE = 50;     // Accounts per transaction batch
const DRY_RUN    = process.env.DRY_RUN === "true"; // Set to true for dry run
const DELAY_MS   = 200;    // ms between batches (rate limiting)

// ── Discriminator helper ───────────────────────────────────────────────────────
function getDiscriminator(accountName: string): Buffer {
  return Buffer.from(
    createHash("sha256")
      .update(`account:${accountName}`)
      .digest()
      .subarray(0, 8)
  );
}

// ── Setup ─────────────────────────────────────────────────────────────────────
async function setup() {
  const keypairFile = process.env.KEYPAIR_PATH ?? `${process.env.HOME}/.config/solana/id.json`;
  const keypairData = JSON.parse(fs.readFileSync(keypairFile, "utf-8"));
  const payer       = Keypair.fromSecretKey(new Uint8Array(keypairData));

  const connection  = new Connection(RPC_URL, { commitment: "confirmed" });
  const wallet      = new Wallet(payer);
  const provider    = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });

  const idl = JSON.parse(fs.readFileSync("./target/idl/my_program.json", "utf-8"));
  const program = new Program(idl, provider);

  return { connection, payer, provider, program };
}

// ── Fetch all unmigrated accounts ─────────────────────────────────────────────
async function fetchUnmigratedAccounts(
  connection: Connection
): Promise<Array<{ pubkey: PublicKey; version: number }>> {
  const discriminator = getDiscriminator("UserState");

  const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
    commitment: "confirmed",
    dataSlice: { offset: 0, length: 9 }, // discriminator (8) + version byte (1, at offset 49)
    filters: [
      {
        memcmp: {
          offset: 0,
          bytes: discriminator.toString("base64"),
          encoding: "base64",
        },
      },
      // Filter: version == 0 (not yet migrated)
      // version field is at byte offset 49 (8 discriminator + 32 owner + 8 balance + 1 = 49)
      {
        memcmp: {
          offset: 49,
          bytes: Buffer.from([0]).toString("base64"), // version === 0
          encoding: "base64",
        },
      },
    ],
  });

  console.log(`Found ${accounts.length} accounts pending migration`);
  return accounts.map(({ pubkey }) => ({ pubkey, version: 0 }));
}

// ── Process a single batch ────────────────────────────────────────────────────
async function migrateBatch(
  program: Program,
  payer: Keypair,
  batch: Array<{ pubkey: PublicKey }>
): Promise<{ succeeded: number; failed: number }> {
  let succeeded = 0;
  let failed    = 0;

  for (const { pubkey } of batch) {
    try {
      if (DRY_RUN) {
        console.log(`  [DRY RUN] Would migrate: ${pubkey.toBase58()}`);
        succeeded++;
        continue;
      }

      const txSig = await program.methods
        .migrateUserState()
        .accounts({
          userState: pubkey,
          payer: payer.publicKey,
          systemProgram: PublicKey.default, // anchor resolves this
        })
        .rpc({ commitment: "confirmed" });

      console.log(`  ✅ ${pubkey.toBase58().slice(0, 16)}…  tx: ${txSig.slice(0, 16)}…`);
      succeeded++;
    } catch (err: any) {
      // Skip already-migrated accounts gracefully
      if (err?.message?.includes("AlreadyMigrated")) {
        console.log(`  ⏭  ${pubkey.toBase58().slice(0, 16)}… already migrated`);
        succeeded++; // Not a failure
      } else {
        console.error(`  ❌ ${pubkey.toBase58().slice(0, 16)}… ERROR: ${err.message}`);
        failed++;
      }
    }
  }

  return { succeeded, failed };
}

// ── Sleep helper ──────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("\n🚀 Solana Migration Script");
  console.log(`   Program:  ${PROGRAM_ID.toBase58()}`);
  console.log(`   Network:  ${RPC_URL}`);
  console.log(`   Dry Run:  ${DRY_RUN}`);
  console.log(`   Batch:    ${BATCH_SIZE} accounts\n`);

  const { connection, payer, program } = await setup();

  // Fetch all accounts that still need migration
  const accounts = await fetchUnmigratedAccounts(connection);

  if (accounts.length === 0) {
    console.log("✅ All accounts are already migrated. Nothing to do.");
    return;
  }

  // Estimate cost
  const rentDelta  = 9; // new bytes added per account
  const rentPerByte = 6960; // lamports per byte (approx)
  const totalLamports = accounts.length * rentDelta * rentPerByte;
  console.log(`💰 Estimated cost: ${(totalLamports / 1e9).toFixed(4)} SOL for ${accounts.length} accounts`);

  if (!DRY_RUN) {
    const balance = await connection.getBalance(payer.publicKey);
    if (balance < totalLamports * 1.1) {
      throw new Error(`Insufficient balance. Have: ${balance / 1e9} SOL, need ~${(totalLamports / 1e9).toFixed(4)} SOL`);
    }
  }

  // Process in batches
  let totalSucceeded = 0;
  let totalFailed    = 0;
  const batches = [];
  for (let i = 0; i < accounts.length; i += BATCH_SIZE) {
    batches.push(accounts.slice(i, i + BATCH_SIZE));
  }

  console.log(`\nProcessing ${batches.length} batch(es)...\n`);

  for (let i = 0; i < batches.length; i++) {
    console.log(`Batch ${i + 1}/${batches.length}:`);
    const { succeeded, failed } = await migrateBatch(program, payer, batches[i]);
    totalSucceeded += succeeded;
    totalFailed    += failed;

    if (i < batches.length - 1) {
      await sleep(DELAY_MS); // Rate limit between batches
    }
  }

  // Final summary
  console.log("\n─────────────────────────────────────────");
  console.log(`Migration complete!`);
  console.log(`  ✅ Succeeded: ${totalSucceeded}`);
  console.log(`  ❌ Failed:    ${totalFailed}`);
  if (totalFailed > 0) {
    console.log(`\n⚠️  Re-run the script to retry failed accounts.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
```

---

## 4. Running the Script

```bash
# Dry run first — always
DRY_RUN=true RPC_URL="https://api.devnet.solana.com" npx ts-node scripts/migrate.ts

# Real run on devnet
RPC_URL="https://api.devnet.solana.com" npx ts-node scripts/migrate.ts

# Real run on mainnet (use Helius for getProgramAccounts support)
RPC_URL="https://mainnet.helius-rpc.com/?api-key=YOUR_KEY" npx ts-node scripts/migrate.ts
```

---

## 5. Calculating `memcmp` Offsets

To filter for a specific field value (like `version == 0`):

```
Offset = 8 (discriminator)
       + sum of all field sizes BEFORE the target field
```

For `UserState` where `version` is the 5th field after `owner(32) + balance(8) + last_active(8) + tier(1)`:

```
Offset = 8 + 32 + 8 + 8 + 1 = 57
```

Always double-check offsets against your Borsh serialization — field order in the struct maps directly to byte offsets.

---

## 6. Common Failure Modes

| Error | Cause | Fix |
|---|---|---|
| `AlreadyMigrated` | Account already at new version | Expected — skip and continue |
| `AccountNotEnoughLamports` | Payer can't fund rent delta | Top up payer wallet |
| `429 Too Many Requests` | RPC rate limit hit | Increase `DELAY_MS`, use Helius |
| `AccountOwnedByWrongProgram` | Fetching wrong program's accounts | Verify `PROGRAM_ID` |
| Transaction too large | Too many accounts in one tx | Reduce `BATCH_SIZE` to 1 |
| `realloc: invalid realloc` | Account already at target size | Add `version == 0` guard in program |

> **See also**: [lazy-migration.md](lazy-migration.md) if account count is too large for eager migration, [deployment.md](deployment.md) for deploying the new program before running this script.
