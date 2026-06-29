# Receipts, Manifests & Audit

A regulated distribution must be **provable after the fact**: which holders, at which slot, were owed what, and what actually moved. Build the audit trail *into* the run, not as an afterthought.

## Three artifacts

1. **Snapshot file** — `owner → balance` at a pinned slot, with exclusions, hashed (`sha256`). Source of truth for "who was owed." See [holder-snapshot.md](holder-snapshot.md).
2. **Distribution manifest** — one row per recipient: `owner, owedAmount, sentAmount, status, signature, confirmedSlot`. Plus header: `snapshotHash`, `payoutMint`, `pool`, `engine`, `treasury`, `startedAt/finishedAt`.
3. **On-chain memo receipts** — a memo on each payout (or a batch anchor) tying the transfer to the campaign + snapshot hash, so the chain itself carries the linkage.

---

## On-chain memo receipts

Attach an SPL Memo to payout transactions so anyone can tie an on-chain transfer to your off-chain manifest without trusting your server.

```typescript
import { TransactionInstruction, PublicKey } from "@solana/web3.js";

const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

// Keep it compact and PII-free: campaign + snapshot hash + (optional) row ref.
export function memoIx(campaignId: string, snapshotHash: string, ref?: string) {
  const payload = `rwa-dist|${campaignId}|${snapshotHash.slice(0, 16)}${ref ? `|${ref}` : ""}`;
  return new TransactionInstruction({
    programId: MEMO_PROGRAM_ID, keys: [], data: Buffer.from(payload, "utf8"),
  });
}
```

- **Push model**: one memo per batch tx is enough (the tx's transfers are the rows). Per-recipient memo only if you need transfer-level provenance.
- **Clawback / forced transfer**: always memo with a reason code + off-chain case reference (never the reason text/PII).
- **Reclaim**: memo the reclaim tx so `claimed + reclaimed == total` is provable on-chain.
- Memos are public — never put names, amounts-as-identity, or case details in them. Reference, don't reveal.

---

## Reconciliation (run this before declaring done)

```typescript
export function reconcile(manifest: { owedAmount: bigint; sentAmount: bigint; status: string }[],
                          pool: bigint) {
  const owed = manifest.reduce((s, r) => s + r.owedAmount, 0n);
  const sent = manifest.reduce((s, r) => s + r.sentAmount, 0n);
  const paidCount = manifest.filter(r => r.status === "confirmed").length;
  const failed = manifest.filter(r => r.status !== "confirmed");
  return {
    ok: owed === pool && sent <= pool && failed.length === 0,
    owed, sent, pool, paidCount, failedCount: failed.length, failed,
  };
}
```

Assert, before reporting success:
- `Σ owed == pool` (snapshot math closed against the pool)
- `Σ sent == Σ owed` (push) **or** `claimed + reclaimed == total` (claim)
- zero unresolved failures (exceptions explicitly listed and dispositioned)
- every `confirmed` row has a real signature that resolves on-chain at `confirmedSlot`

The `/verify-distribution` command automates re-checking a manifest against live chain state.

---

## Investor reporting

From the manifest, generate per-investor and aggregate reports the transfer agent/auditor can use:

- **Per investor**: amount owed, amount received, tx signature(s), date — exportable for tax/statements (1099-style data feeds, etc., handled by the registrar).
- **Aggregate**: total distributed, recipient count, unclaimed (claim model), reclaim record, fees paid.
- **Provenance chain**: snapshot slot + hash → manifest → on-chain signatures → memos. Anyone can walk it: re-derive the snapshot hash, find the memos, confirm the transfers.

Keep reports and manifests in the transfer-agent system of record (they're cap-table-sensitive), out of git, and access-controlled.

---

## Pitfalls

- No snapshot hash in the manifest/memo → can't prove which holder set was used.
- PII in memos → permanent public leak.
- Declaring success on sent (not confirmed) signatures → phantom payments.
- Not reconciling claim `total` against `claimed + reclaimed` → unaccounted escrow.
- Storing holder manifests in the repo → cap-table leak (the shipped `.gitignore` blocks `*.snapshot.json`, `*.merkle.json`, `artifacts/`).

## Resources
- SPL Memo program: https://spl.solana.com/memo
- Transaction confirmation/commitment: https://solana.com/docs/rpc#configuring-state-commitment
- See [holder-snapshot.md](holder-snapshot.md) (hashing) and [distributions.md](distributions.md) (idempotency ledger).
