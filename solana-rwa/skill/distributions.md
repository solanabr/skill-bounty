# Distribution Engines

You have a snapshot and a pool of payout tokens (usually USDC). Now move value to holders — correctly, idempotently, and provably. Two engines; pick deliberately.

## Push vs Claim — decision table

| Factor | **Pro-rata Push** | **Merkle Claim** |
|--------|-------------------|------------------|
| Who pays gas | Issuer (one fee per transfer) | Holder (claims own) |
| Recipients | ≤ ~5,000 practical | Unlimited (millions) |
| Up-front cost | Issuer funds all ATAs + fees | Issuer funds tree + treasury only |
| Unclaimed handling | N/A (everyone paid) | Reclaim after deadline |
| Timing control | Issuer-controlled, atomic-ish | Holder-driven, open window |
| Hooked/frozen recipients | Must be resolved first (transfer aborts) | Claimer must self-resolve; you set a deadline |
| Best for | Coupons/dividends to a known, vetted holder set | Public airdrops, large/unknown sets, optional claims |
| Audit | Manifest + per-tx memos | On-chain root + per-claim events |

**Rule of thumb for RWA:** a periodic **coupon/dividend to a vetted, allowlisted holder set** → **push** (you control timing and everyone is already KYC'd). A **broad token distribution / rewards / optional claim** → **Merkle claim** (see [merkle-distributor.md](merkle-distributor.md)).

---

## Pro-rata push: the four invariants

1. **Idempotent** — re-running after a crash must never double-pay. Track per-recipient completion keyed by `(snapshotHash, recipient)`; skip anyone already confirmed.
2. **Batched within limits** — pack multiple transfers per transaction (respect 1232-byte tx size and CU budget), but small enough to land reliably.
3. **Settlement-confirmed** — a sent signature is not a paid recipient. Confirm to `finalized` (or `confirmed` + verify) before marking done.
4. **Reconcilable** — emit a memo receipt and write a manifest row per recipient; at the end assert `Σ sent == pool` and `paid == eligible`. See [receipts-audit.md](receipts-audit.md).

### Idempotency ledger (local, append-only)

```typescript
// One line per confirmed payout. On restart, load into a Set and skip.
// key = `${snapshotHash}:${recipient}` → guarantees no double-pay across runs.
import { appendFileSync, readFileSync, existsSync } from "node:fs";

export class PayoutLedger {
  private done = new Set<string>();
  constructor(private path: string, private snapshotHash: string) {
    if (existsSync(path)) for (const line of readFileSync(path, "utf8").split("\n")) {
      const [hash, recipient] = line.split(",");
      if (hash === snapshotHash && recipient) this.done.add(recipient);
    }
  }
  has(recipient: string) { return this.done.has(recipient); }
  record(recipient: string, sig: string) {
    this.done.add(recipient);
    appendFileSync(this.path, `${this.snapshotHash},${recipient},${sig},${Date.now()}\n`);
  }
}
```

### Batched transfer loop (USDC payout)

```typescript
import { Connection, Keypair, PublicKey, Transaction, ComputeBudgetProgram,
         sendAndConfirmTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction,
         createTransferCheckedInstruction, TOKEN_PROGRAM_ID } from "@solana/spl-token";

const PAYOUTS_PER_TX = 6;          // tune: fewer if creating ATAs / hooked mint
const PAYOUT_MINT = new PublicKey("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"); // USDC
const PAYOUT_DECIMALS = 6;

export async function pushDistribute(
  connection: Connection,
  payer: Keypair,                  // fee payer + treasury authority (use a Squads-controlled signer in prod)
  treasuryAta: PublicKey,          // source USDC ATA owned by the distributor authority
  rows: { owner: string; amount: bigint }[],
  ledger: PayoutLedger,
) {
  const pending = rows.filter(r => r.amount > 0n && !ledger.has(r.owner));
  for (let i = 0; i < pending.length; i += PAYOUTS_PER_TX) {
    const batch = pending.slice(i, i + PAYOUTS_PER_TX);
    const tx = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }), // priority fee
    );
    for (const r of batch) {
      const ownerPk = new PublicKey(r.owner);
      const destAta = getAssociatedTokenAddressSync(PAYOUT_MINT, ownerPk, true, TOKEN_PROGRAM_ID);
      tx.add(
        createAssociatedTokenAccountIdempotentInstruction(
          payer.publicKey, destAta, ownerPk, PAYOUT_MINT, TOKEN_PROGRAM_ID), // safe if exists
        createTransferCheckedInstruction(
          treasuryAta, PAYOUT_MINT, destAta, payer.publicKey,
          r.amount, PAYOUT_DECIMALS, [], TOKEN_PROGRAM_ID),
      );
    }
    try {
      const sig = await sendAndConfirmTransaction(connection, tx, [payer], { commitment: "finalized" });
      for (const r of batch) ledger.record(r.owner, sig); // mark only AFTER confirmation
    } catch (e) {
      // Two-strike rule: on a second failure of the same batch, STOP and surface it.
      throw new Error(`Batch ${i / PAYOUTS_PER_TX} failed at recipient ${batch[0].owner}: ${e}`);
    }
  }
}
```

Notes:
- **Payout token here is plain USDC (legacy SPL)** so `createTransferCheckedInstruction` is correct. If you are distributing a **hooked Token-2022 asset** instead of stablecoin, use `createTransferCheckedWithTransferHookInstruction` and ensure every recipient is allowlisted/thawed (see [compliance-gating.md](compliance-gating.md)).
- **`createAssociatedTokenAccountIdempotentInstruction`** is what makes re-runs safe at the ATA level — it no-ops if the account exists.
- **Priority fee**: set a compute unit price so payout txs land during congestion. Optionally `setComputeUnitLimit` after simulating.
- **Fund the source**: assert `treasuryAta` balance ≥ `Σ amounts` before starting; abort otherwise (don't half-distribute).

---

## Partial-failure recovery

- The ledger makes the script **resumable**: crash anywhere, restart, and it skips confirmed recipients.
- For a recipient that fails repeatedly (e.g. a contract that can't hold the token, or a frozen account): flag it into an **exceptions list**, don't block the run. Resolve exceptions out-of-band (resolve KYC, or move them to a claim).
- Never mark a recipient done on a *sent-but-unconfirmed* signature — only after confirmation. A dropped tx that you marked done is an underpayment that's hard to detect later.

---

## Dry-run before mainnet (non-negotiable for value flows)

1. **Simulate** every batch (`simulateTransaction`) to catch missing ATAs / hook failures / insufficient funds before sending.
2. **Fork-test**: run the entire distribution against a **Surfpool / mainnet fork** loaded with the real holder set (see `solana-dev → testing.md`). Verify final balances and the manifest reconcile.
3. **Estimate cost**: `recipients × (per-transfer fee + priority fee) + ATA-creation rent for new recipients`. Surface the total to the user before executing.

---

## Pitfalls

- Marking recipients done before confirmation → silent underpayment.
- Distributing a hooked asset with the non-hook transfer instruction → every transfer aborts.
- Forgetting ATA rent for recipients without an ATA → out-of-funds mid-run.
- Sending to pool/escrow accounts from the snapshot → value lost to a contract. Filter in the snapshot (see [holder-snapshot.md](holder-snapshot.md)).
- Floating-point share math → rounding drift; use integer base-unit math and assert the sum.
- No priority fee during congestion → batches expire, run stalls.

## Resources
- Jito merkle distributor (claim engine lineage): https://github.com/jito-foundation/distributor
- Streamflow distribution platform: https://streamflow.finance/
- Compute budget / priority fees: https://solana.com/docs/core/fees
- See [merkle-distributor.md](merkle-distributor.md) for the claim engine and [receipts-audit.md](receipts-audit.md) for reconciliation.
