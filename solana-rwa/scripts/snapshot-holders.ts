#!/usr/bin/env -S npx tsx
/**
 * snapshot-holders.ts — slot-pinned holder snapshot of an SPL / Token-2022 mint.
 *
 * Produces a deterministic, reproducible snapshot for a distribution:
 *   - pinned to a finalized slot (captured from RPC context)
 *   - extension-aware decode (works for legacy SPL and Token-2022)
 *   - issuer/treasury/pool exclusions + dust filter
 *   - owner-sorted (byte-stable) JSON + CSV, with a sha256 of the JSON
 *
 * Usage:
 *   npx tsx scripts/snapshot-holders.ts \
 *     --mint <MINT> --rpc <RPC_URL> \
 *     [--program token2022|legacy|auto] \
 *     [--exclude <PUBKEY,PUBKEY,...>] [--min <baseUnits>] [--out <dir>]
 *
 * NOTE: holder data is cap-table-sensitive — the default --out (artifacts/) is git-ignored.
 * For very large mints, point --rpc at a paginating/DAS provider (Helius/Triton).
 */
import { Connection, PublicKey } from "@solana/web3.js";
import { unpackAccount, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Holder { owner: string; amount: string; account: string; }
interface Snapshot {
  mint: string; tokenProgram: string; slot: number; takenAt: string;
  exclusions: string[]; minAmount: string;
  totalHolders: number; totalSupplyHeld: string; holders: Holder[];
}

function arg(flag: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

async function resolveProgram(conn: Connection, mint: PublicKey, choice: string): Promise<PublicKey> {
  if (choice === "legacy") return TOKEN_PROGRAM_ID;
  if (choice === "token2022") return TOKEN_2022_PROGRAM_ID;
  // auto: inspect the mint's owner
  const info = await conn.getAccountInfo(mint, "finalized");
  if (!info) throw new Error(`Mint ${mint.toBase58()} not found`);
  if (info.owner.equals(TOKEN_2022_PROGRAM_ID)) return TOKEN_2022_PROGRAM_ID;
  if (info.owner.equals(TOKEN_PROGRAM_ID)) return TOKEN_PROGRAM_ID;
  throw new Error(`Mint owner ${info.owner.toBase58()} is not a known token program`);
}

async function main() {
  const mintStr = arg("--mint");
  const rpc = arg("--rpc", process.env.RPC_URL);
  if (!mintStr || !rpc) {
    console.error("required: --mint <MINT> --rpc <URL> (or RPC_URL env)");
    process.exit(1);
  }
  const mint = new PublicKey(mintStr);
  const minAmount = BigInt(arg("--min", "1")!);
  const exclude = new Set((arg("--exclude", "") || "").split(",").map(s => s.trim()).filter(Boolean));
  const outDir = arg("--out", "artifacts");

  const conn = new Connection(rpc, "finalized");
  const tokenProgram = await resolveProgram(conn, mint, arg("--program", "auto")!);

  // withContext → the slot the read was served at = the pinned snapshot slot.
  const res = await conn.getProgramAccounts(tokenProgram, {
    commitment: "finalized",
    withContext: true,
    filters: [{ memcmp: { offset: 0, bytes: mint.toBase58() } }],
  });
  const slot = res.context.slot;

  const holders: Holder[] = [];
  let totalHeld = 0n;
  for (const { pubkey, account } of res.value) {
    const decoded = unpackAccount(pubkey, account, tokenProgram);
    const owner = decoded.owner.toBase58();
    if (decoded.amount < minAmount) continue;
    if (exclude.has(owner)) continue;
    holders.push({ owner, amount: decoded.amount.toString(), account: pubkey.toBase58() });
    totalHeld += decoded.amount;
  }
  holders.sort((a, b) => (a.owner < b.owner ? -1 : a.owner > b.owner ? 1 : 0));

  const snapshot: Snapshot = {
    mint: mint.toBase58(), tokenProgram: tokenProgram.toBase58(), slot,
    takenAt: new Date().toISOString(), exclusions: [...exclude].sort(),
    minAmount: minAmount.toString(), totalHolders: holders.length,
    totalSupplyHeld: totalHeld.toString(), holders,
  };

  const json = JSON.stringify(snapshot, null, 2);
  const hash = createHash("sha256").update(json).digest("hex");

  mkdirSync(outDir!, { recursive: true });
  const jsonPath = join(outDir!, `snapshot-${mint.toBase58().slice(0, 8)}-${slot}.json`);
  const csvPath = join(outDir!, `holders-${mint.toBase58().slice(0, 8)}-${slot}.csv`);
  writeFileSync(jsonPath, json);
  writeFileSync(csvPath, "owner,amount,account\n" +
    holders.map(h => `${h.owner},${h.amount},${h.account}`).join("\n") + "\n");

  console.log(`mint            ${snapshot.mint}`);
  console.log(`token program   ${snapshot.tokenProgram}`);
  console.log(`pinned slot     ${slot}`);
  console.log(`holders         ${snapshot.totalHolders}`);
  console.log(`total held      ${snapshot.totalSupplyHeld} (base units)`);
  console.log(`excluded        ${snapshot.exclusions.length}`);
  console.log(`sha256          ${hash}   <- record in manifest + on-chain memo`);
  console.log(`json            ${jsonPath}`);
  console.log(`csv             ${csvPath}`);
}

main().catch(e => { console.error(e); process.exit(1); });
