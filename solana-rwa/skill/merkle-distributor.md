# Merkle Claim Distributor

When recipients should claim (gas on them), the set is large, or claims are optional, use a Merkle distributor: publish one **root** on-chain, holders submit a **proof** to claim their leaf, and you **reclaim** what's unclaimed after a deadline.

> **Don't reinvent the program.** The Jito merkle distributor (`mERKcfxMC5SqJn4Ld4BUris3WKZZ1ojjWJ3A3J5CKxv`) is the audited, canonical lineage and supports instant + linear-unlock. Streamflow and TokenTable offer no-code/hosted variants. Build a custom program only when you need claim-time logic those don't provide (e.g. claim gated by your transfer-hook allowlist). This skill owns **tree construction, leaf schema, proof generation, and reclaim** — the parts you get wrong even when reusing a program.

---

## How it works

```
snapshot ──> build leaves (index, claimant, amount) ──> Merkle tree ──> root
   root + total ──> on-chain Distributor account (holds/escrows the payout tokens)
   claimant ──> submit (index, amount, proof) ──> program verifies proof + ClaimStatus PDA ──> transfer
   after deadline ──> issuer reclaims unclaimed from the Distributor treasury
```

The on-chain program stores only the **32-byte root** plus accounting. Per-claimant data lives off-chain in the published tree; a `ClaimStatus` PDA per claimant prevents double-claims.

---

## Leaf schema & tree construction

Leaf = `keccak256(index_u64_le || claimant_pubkey || amount_u64_le)`. **Hash leaves and internal nodes consistently** with the on-chain verifier — match the exact program you target (Jito sorts node pairs and uses a leaf/intermediate domain separation). Mismatched hashing = every proof fails.

```typescript
import { keccak_256 } from "@noble/hashes/sha3";
import { PublicKey } from "@solana/web3.js";

export interface ClaimLeaf { index: number; claimant: string; amount: bigint; }

const leafHash = (l: ClaimLeaf): Buffer => {
  const idx = Buffer.alloc(8);  idx.writeBigUInt64LE(BigInt(l.index));
  const amt = Buffer.alloc(8);  amt.writeBigUInt64LE(l.amount);
  const pk  = new PublicKey(l.claimant).toBuffer();
  return Buffer.from(keccak_256(Buffer.concat([idx, pk, amt])));
};

// Sorted-pair Merkle (matches the common Solana distributor convention).
const hashPair = (a: Buffer, b: Buffer): Buffer => {
  const [x, y] = Buffer.compare(a, b) <= 0 ? [a, b] : [b, a];
  return Buffer.from(keccak_256(Buffer.concat([x, y])));
};

export function buildTree(leaves: ClaimLeaf[]) {
  let level = leaves.map(leafHash);
  const layers = [level];
  while (level.length > 1) {
    const next: Buffer[] = [];
    for (let i = 0; i < level.length; i += 2)
      next.push(i + 1 < level.length ? hashPair(level[i], level[i + 1]) : level[i]);
    layers.push(next);
    level = next;
  }
  return { root: level[0] ?? Buffer.alloc(32), layers };
}

export function proofFor(layers: Buffer[][], index: number): Buffer[] {
  const proof: Buffer[] = [];
  let idx = index;
  for (let l = 0; l < layers.length - 1; l++) {
    const sib = idx ^ 1;
    if (sib < layers[l].length) proof.push(layers[l][sib]);
    idx = Math.floor(idx / 2);
  }
  return proof;
}
```

A runnable CLI that turns a snapshot into `{ root, total, leaves[], proofs[] }` ships at [`scripts/build-merkle.ts`](../scripts/build-merkle.ts).

> **Always confirm the hashing convention against the deployed program** (leaf prefix byte, sorted vs positional pairing, keccak vs sha256). Generate proofs, then **verify a sample of them against the program's verifier on a fork** before publishing the root. Publishing a root whose proofs don't verify strands every claimant.

---

## On-chain program (delegate scaffolding to core skill)

The claim program (`solana-dev → programs-anchor.md`) holds:

- `MerkleDistributor` account: `root: [u8;32]`, `mint`, `total_amount`, `claimed_amount`, `clawback_receiver`, `clawback_start_ts`, `admin`, `bump`.
- `ClaimStatus` PDA: `seeds = ["claim", distributor, claimant]` — its existence ⇒ already claimed (double-claim guard).
- `claim(index, amount, proof)`: recompute the leaf, verify the proof against `root`, create `ClaimStatus`, transfer `amount` from the distributor's treasury ATA to the claimant, bump `claimed_amount`.
- `clawback()`: after `clawback_start_ts`, send `total - claimed` back to `clawback_receiver`.

**RWA-specific claim gate:** if the asset is hooked/allowlisted, the claim transfer must use the transfer-hook path and the claimant must be allowlisted — otherwise the claim aborts. Either pre-allowlist claimants or have the claim instruction CPI an allowlist check. This is the one place a generic distributor is insufficient for a compliant asset.

---

## Reclaim (unclaimed tokens)

Always set a **claim deadline** and a **clawback receiver** at setup. After the deadline, reclaim the remainder — for RWA this is often *required* (un-disbursed investor funds can't sit in an open escrow indefinitely). Record the reclaim with a memo receipt (see [receipts-audit.md](receipts-audit.md)) and reconcile: `claimed + reclaimed == total`.

---

## Publishing the tree

- Publish the **full tree + per-leaf proofs** somewhere immutable and public (IPFS/Arweave) so claimants can fetch proofs trustlessly; a claim UI reads it.
- Publish the **root + tree file hash** in your manifest and an on-chain memo so the mapping root↔file is provable.
- Never publish more than necessary about claimants — index + pubkey + amount is the leaf; don't attach identity.

---

## Pitfalls

- Hashing convention mismatch with the program → all proofs fail. Verify on a fork first.
- No `ClaimStatus` / weak PDA seeds → double-claims drain the treasury.
- No deadline / clawback → funds locked forever.
- Hooked asset + generic distributor → claims abort for non-allowlisted claimants.
- Treasury underfunded vs `total_amount` → late claimants can't claim.
- Index reuse across two trees with the same distributor → proof collisions; new distribution = new distributor account.

## Resources
- Jito distributor (program + CLI): https://github.com/jito-foundation/distributor
- TokenTable merkle distributor docs: https://docs.tokentable.xyz/for-developers/airdrop/solana/merkle-distributor
- Streamflow airdrops: https://streamflow.finance/airdrops
- `@noble/hashes` (keccak): https://github.com/paulmillr/noble-hashes
