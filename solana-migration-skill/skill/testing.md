# Migration Testing

> **Load this file when**: The user wants to write tests for their migration instruction, asks about LiteSVM, wants to set up regression fixtures, or asks about CI/CD for program upgrades.

---

## 1. Testing Stack

| Tool | Purpose | Why |
|---|---|---|
| **LiteSVM** | Fast, synchronous Solana VM in TypeScript | No validator startup, ~10ms per test, full account control |
| **Anchor Test** | Integration tests on localnet | Full end-to-end with real validator |
| **GitHub Actions** | CI gate on every PR | Automated safety net |

**Prefer LiteSVM** for migration unit tests — you can set account data to arbitrary byte layouts, simulating v0 accounts without needing to actually deploy a v0 program.

---

## 2. LiteSVM: Migration Unit Tests

### Install

```bash
npm install litesvm @coral-xyz/anchor @solana/web3.js
npm install -D typescript ts-node @types/node
```

### Test: lazy migration upgrades a v0 account on first interaction

```typescript
import { LiteSvm } from "litesvm";
import {
  PublicKey,
  Keypair,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { Program, AnchorProvider, BorshCoder, Wallet } from "@coral-xyz/anchor";
import { createHash } from "crypto";
import * as assert from "assert";
import * as fs from "fs";

// ── Helpers ───────────────────────────────────────────────────────────────────
function discriminator(name: string): Buffer {
  return Buffer.from(
    createHash("sha256").update(`account:${name}`).digest().subarray(0, 8)
  );
}

// ── Serialize a v0 UserState account (old layout, no new fields) ──────────────
function serializeV0UserState(owner: PublicKey, balance: bigint, bump: number): Buffer {
  const buf = Buffer.alloc(8 + 32 + 8 + 1); // 49 bytes: disc + owner + balance + bump
  discriminator("UserState").copy(buf, 0);
  owner.toBytes().forEach((b, i) => buf.writeUInt8(b, 8 + i));
  buf.writeBigUInt64LE(balance, 40);
  buf.writeUInt8(bump, 48);
  // Note: version, last_active, tier fields don't exist in v0 layout
  return buf;
}

// ── Test suite ────────────────────────────────────────────────────────────────
describe("UserState lazy migration", () => {
  let svm: LiteSvm;
  let payer: Keypair;
  let user: Keypair;
  let userStatePda: PublicKey;
  let bump: number;

  const idl = JSON.parse(fs.readFileSync("./target/idl/my_program.json", "utf-8"));
  const PROGRAM_ID = new PublicKey(idl.address);

  beforeEach(() => {
    svm = new LiteSvm();
    payer = Keypair.generate();
    user  = Keypair.generate();

    // Fund payer
    svm.airdrop(payer.publicKey, BigInt(10 * LAMPORTS_PER_SOL));

    // Derive PDA
    [userStatePda, bump] = PublicKey.findProgramAddressSync(
      [Buffer.from("user-state"), user.publicKey.toBytes()],
      PROGRAM_ID
    );

    // Load program into LiteSVM
    const programBuf = fs.readFileSync("./target/deploy/my_program.so");
    svm.addProgram(PROGRAM_ID, programBuf);
  });

  it("migrates a v0 account to v1 on first deposit", async () => {
    // ── Arrange: Create a v0 account directly in SVM state ──────────────────
    const v0Data = serializeV0UserState(user.publicKey, 0n, bump);
    const rentExempt = svm.minimumBalanceForRentExemption(BigInt(v0Data.length));

    svm.setAccount(userStatePda, {
      lamports: rentExempt,
      data: v0Data,
      owner: PROGRAM_ID,
      executable: false,
    });

    // Confirm: v0 account is 49 bytes, version byte doesn't exist
    const before = svm.getAccount(userStatePda)!;
    assert.equal(before.data.length, 49, "v0 account should be 49 bytes");

    // ── Act: Call the deposit instruction (triggers lazy migration) ──────────
    const provider = new AnchorProvider(
      svm.toRpcClient() as any,
      new Wallet(payer),
      { commitment: "confirmed" }
    );
    const program = new Program(idl, provider);

    await program.methods
      .deposit(new BN(1_000_000))
      .accounts({
        userState: userStatePda,
        owner: user.publicKey,
        payer: payer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([user, payer])
      .rpc();

    // ── Assert: Account is now v1 layout ────────────────────────────────────
    const after = svm.getAccount(userStatePda)!;

    // Size should have increased to v1 (59 bytes)
    assert.equal(after.data.length, 59, "Account should be reallocated to v1 size");

    // Deserialize and verify fields
    const coder  = new BorshCoder(idl);
    const state  = coder.accounts.decode("UserState", after.data);

    assert.equal(state.version, 1,          "version should be 1 after migration");
    assert.equal(state.balance.toString(), "1000000", "balance should be updated");
    assert.ok(state.lastActive > 0,         "last_active should be initialized");
    assert.equal(state.tier, 0,             "tier should be initialized to 0");
    assert.ok(
      state.owner.equals(user.publicKey),
      "owner should be preserved from v0 layout"
    );
  });

  it("does NOT re-migrate a v1 account", async () => {
    // Arrange: Account already at v1 (59 bytes)
    const v1Data = Buffer.alloc(59);
    discriminator("UserState").copy(v1Data, 0);
    user.publicKey.toBytes().forEach((b, i) => v1Data.writeUInt8(b, 8 + i));
    v1Data.writeBigUInt64LE(5_000_000n, 40); // balance
    v1Data.writeBigInt64LE(BigInt(Date.now() / 1000), 48); // last_active
    v1Data.writeUInt8(2, 56); // tier
    v1Data.writeUInt8(1, 57); // version = 1 ← already migrated
    v1Data.writeUInt8(bump, 58);

    svm.setAccount(userStatePda, {
      lamports: svm.minimumBalanceForRentExemption(59n),
      data: v1Data,
      owner: PROGRAM_ID,
      executable: false,
    });

    const provider = new AnchorProvider(svm.toRpcClient() as any, new Wallet(payer), {});
    const program  = new Program(idl, provider);

    // Act: Deposit should succeed WITHOUT re-migrating
    await program.methods
      .deposit(new BN(500_000))
      .accounts({
        userState: userStatePda,
        owner: user.publicKey,
        payer: payer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([user, payer])
      .rpc();

    // Assert: Version is still 1, size unchanged, tier preserved
    const after = svm.getAccount(userStatePda)!;
    const coder  = new BorshCoder(idl);
    const state  = coder.accounts.decode("UserState", after.data);

    assert.equal(state.version, 1,     "version should still be 1");
    assert.equal(state.tier, 2,        "tier should be preserved (not reset to 0)");
    assert.equal(after.data.length, 59, "size should be unchanged");
  });
});
```

---

## 3. Anchor Integration Test: Eager Migration

```typescript
// tests/eager-migration.ts
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { MyProgram } from "../target/types/my_program";
import { createHash } from "crypto";
import * as assert from "assert";

describe("eager migration instruction", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.MyProgram as Program<MyProgram>;
  const payer   = provider.wallet.publicKey;

  let userState: anchor.web3.PublicKey;

  before(async () => {
    // Initialize a v0 account (using the old program's init instruction or direct account creation)
    [userState] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("user-state"), payer.toBytes()],
      program.programId
    );

    // Create the account with old layout (simulate old program state)
    // In practice, you'd have a fixture or use a deployed old program on localnet
    await program.methods.initializeV0().accounts({ userState, payer }).rpc();
  });

  it("migrate instruction upgrades v0 → v1", async () => {
    const before = await program.account.userState.fetch(userState);
    assert.equal(before.version, 0, "should start at v0");

    await program.methods
      .migrateUserState()
      .accounts({ userState, payer })
      .rpc();

    const after = await program.account.userState.fetch(userState);
    assert.equal(after.version, 1,  "should be v1 after migration");
    assert.ok(after.lastActive > 0, "lastActive should be set");
    assert.equal(after.tier, 0,     "tier should be initialized");
  });

  it("migrate is idempotent — calling twice does not error or corrupt", async () => {
    // Second call should fail gracefully (AlreadyMigrated error)
    try {
      await program.methods.migrateUserState().accounts({ userState, payer }).rpc();
      assert.fail("Should have thrown AlreadyMigrated");
    } catch (err: any) {
      assert.ok(
        err.message.includes("AlreadyMigrated"),
        `Expected AlreadyMigrated, got: ${err.message}`
      );
    }
  });
});
```

---

## 4. Discriminator Integrity Regression Test

Run this after every IDL change to catch accidental discriminator breaks:

```typescript
// tests/discriminator-regression.ts
import { createHash } from "crypto";
import * as assert from "assert";
import oldIdl from "./fixtures/my_program_v1.json";
import newIdl from "../target/idl/my_program.json";

function disc(name: string): string {
  return createHash("sha256")
    .update(`account:${name}`)
    .digest()
    .subarray(0, 8)
    .toString("hex");
}

describe("discriminator regression", () => {
  const oldAccounts = new Map(oldIdl.accounts.map((a: any) => [a.name, disc(a.name)]));
  const newAccounts = new Map(newIdl.accounts.map((a: any) => [a.name, disc(a.name)]));

  for (const [name, oldDisc] of oldAccounts) {
    it(`${name}: discriminator unchanged`, () => {
      const newDisc = newAccounts.get(name);
      assert.ok(
        newDisc !== undefined,
        `Account '${name}' was removed or renamed! This is a breaking discriminator change.`
      );
      assert.equal(
        newDisc, oldDisc,
        `Discriminator changed for '${name}'! Old: ${oldDisc}, New: ${newDisc}`
      );
    });
  }
});
```

Store old IDL fixtures in `tests/fixtures/` and commit them. Run this in CI on every PR.

---

## 5. GitHub Actions CI Snippet

```yaml
# .github/workflows/test.yml
name: Program Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    name: Anchor Tests + Migration Regression
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - name: Install Solana CLI
        run: |
          sh -c "$(curl -sSfL https://release.solana.com/stable/install)"
          echo "$HOME/.local/share/solana/install/active_release/bin" >> $GITHUB_PATH

      - name: Install Anchor CLI
        run: |
          npm install -g @coral-xyz/anchor-cli@0.31.0

      - name: Install Node dependencies
        run: npm ci

      - name: Build program
        run: anchor build

      - name: Run discriminator regression tests
        run: npx ts-node tests/discriminator-regression.ts

      - name: Run LiteSVM migration tests
        run: npm test -- --grep "migration"

      - name: Run full anchor test suite
        run: anchor test --skip-build
```

---

## 6. Pre-Deploy Testing Checklist

- [ ] LiteSVM test: v0 account migrates correctly on first instruction call
- [ ] LiteSVM test: v1 account NOT re-migrated (idempotency)
- [ ] Discriminator regression: all existing account names unchanged
- [ ] Size regression: calculated byte sizes match `SPACE` constants
- [ ] Anchor integration test: full migration instruction flow on localnet
- [ ] Devnet test: deployed new program, ran migration script on ~100 test accounts
- [ ] Verified post-migration account state by fetching and decoding on devnet

> **See also**: [eager-migration.md](eager-migration.md) for the migration script, [lazy-migration.md](lazy-migration.md) for lazy pattern tests, [deployment.md](deployment.md) for devnet test procedures.
