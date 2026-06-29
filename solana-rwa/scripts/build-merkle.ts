#!/usr/bin/env -S npx tsx
/**
 * build-merkle.ts — turn a snapshot (or an explicit allocation file) into a
 * Merkle claim distribution payload: { root, total, leaves[], proofs{} }.
 *
 * Two input modes:
 *   --snapshot <file> --pool <baseUnits>   pro-rata: split `pool` by held balance
 *   --allocations <file>                   explicit: [{ "claimant": "<pk>", "amount": "<baseUnits>" }]
 *
 * Usage:
 *   npx tsx scripts/build-merkle.ts --snapshot artifacts/snapshot-XXXX.json --pool 1000000000 --out artifacts/
 *   npx tsx scripts/build-merkle.ts --allocations alloc.json --out artifacts/
 *
 * Leaf = keccak256(index_u64_le || claimant_pubkey || amount_u64_le), sorted-pair tree.
 * IMPORTANT: confirm this hashing convention matches your deployed claim program,
 * and verify a sample proof against the program's verifier on a fork before publishing the root.
 */
import { PublicKey } from "@solana/web3.js";
import { keccak_256 } from "@noble/hashes/sha3";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Leaf { index: number; claimant: string; amount: string; }

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : undefined;
}

function leafHash(l: Leaf): Uint8Array {
  const idx = Buffer.alloc(8); idx.writeBigUInt64LE(BigInt(l.index));
  const amt = Buffer.alloc(8); amt.writeBigUInt64LE(BigInt(l.amount));
  const pk = new PublicKey(l.claimant).toBuffer();
  return keccak_256(Buffer.concat([idx, pk, amt]));
}

function hashPair(a: Uint8Array, b: Uint8Array): Uint8Array {
  const [x, y] = Buffer.compare(Buffer.from(a), Buffer.from(b)) <= 0 ? [a, b] : [b, a];
  return keccak_256(Buffer.concat([Buffer.from(x), Buffer.from(y)]));
}

function buildLayers(leaves: Leaf[]): Uint8Array[][] {
  let level = leaves.map(leafHash);
  const layers = [level];
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2)
      next.push(i + 1 < level.length ? hashPair(level[i], level[i + 1]) : level[i]);
    layers.push(next);
    level = next;
  }
  return layers;
}

function proofFor(layers: Uint8Array[][], index: number): string[] {
  const proof: string[] = [];
  let idx = index;
  for (let l = 0; l < layers.length - 1; l++) {
    const sib = idx ^ 1;
    if (sib < layers[l].length) proof.push(Buffer.from(layers[l][sib]).toString("hex"));
    idx = Math.floor(idx / 2);
  }
  return proof;
}

function proRata(holders: { owner: string; amount: string }[], pool: bigint): Leaf[] {
  const total = holders.reduce((s, h) => s + BigInt(h.amount), 0n);
  if (total === 0n) throw new Error("snapshot has zero total held");
  // sort by amount desc so the rounding remainder lands on the largest holder
  const sorted = [...holders].sort((a, b) => (BigInt(b.amount) > BigInt(a.amount) ? 1 : -1));
  let allocated = 0n;
  const leaves = sorted.map((h, index) => {
    const amount = (BigInt(h.amount) * pool) / total;
    allocated += amount;
    return { index, claimant: h.owner, amount: amount.toString() };
  });
  const remainder = pool - allocated;
  if (remainder > 0n && leaves.length) leaves[0].amount = (BigInt(leaves[0].amount) + remainder).toString();
  return leaves;
}

function main() {
  const outDir = arg("--out") ?? "artifacts";
  let leaves: Leaf[];

  const snapshotPath = arg("--snapshot");
  const allocationsPath = arg("--allocations");

  if (snapshotPath) {
    const pool = BigInt(arg("--pool") ?? "0");
    if (pool <= 0n) throw new Error("--pool <baseUnits> is required with --snapshot");
    const snap = JSON.parse(readFileSync(snapshotPath, "utf8"));
    leaves = proRata(snap.holders, pool);
  } else if (allocationsPath) {
    const raw: { claimant: string; amount: string }[] = JSON.parse(readFileSync(allocationsPath, "utf8"));
    leaves = raw.map((r, index) => ({ index, claimant: r.claimant, amount: BigInt(r.amount).toString() }));
  } else {
    console.error("provide --snapshot <file> --pool <baseUnits>  OR  --allocations <file>");
    process.exit(1);
    return;
  }

  const total = leaves.reduce((s, l) => s + BigInt(l.amount), 0n);
  const layers = buildLayers(leaves);
  const root = Buffer.from(layers[layers.length - 1][0] ?? Buffer.alloc(32)).toString("hex");
  const proofs: Record<string, string[]> = {};
  for (const l of leaves) proofs[l.claimant] = proofFor(layers, l.index);

  const payload = { root, total: total.toString(), count: leaves.length, leaves, proofs };
  const json = JSON.stringify(payload, null, 2);
  const fileHash = createHash("sha256").update(json).digest("hex");

  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `merkle-${root.slice(0, 8)}.json`);
  writeFileSync(outPath, json);

  console.log(`recipients   ${leaves.length}`);
  console.log(`total        ${total.toString()} (base units)`);
  console.log(`root         0x${root}`);
  console.log(`file sha256  ${fileHash}`);
  console.log(`out          ${outPath}`);
  console.log(`\nnext: fund the distributor treasury with exactly ${total.toString()},`);
  console.log(`set the root on-chain, and verify a sample proof against the program before publishing.`);
}

main();
