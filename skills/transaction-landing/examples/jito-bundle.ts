/**
 * jito-bundle.ts
 *
 * Build an atomic Jito bundle (max 5 transactions, executed sequentially,
 * all-or-nothing) with a tip in the LAST transaction, submit it via the
 * regional block engine, and poll for status.
 *
 * Run: RPC_URL=... npx tsx jito-bundle.ts
 * Deps: @solana/web3.js
 *
 * Notes:
 *  - The tip is what orders the bundle in Jito's auction; a priority fee does
 *    NOT affect bundle ordering.
 *  - The tip MUST go to a Jito tip account, in the last tx, and the tip
 *    account must NOT be referenced via an Address Lookup Table.
 *  - base64 encoding is recommended (base58 is deprecated/slow).
 */
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

const connection = new Connection(
  process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com",
  "confirmed",
);

// Pick a region close to you; "mainnet" (global) also works. See resources/jito-endpoints.md
const BLOCK_ENGINE = "https://mainnet.block-engine.jito.wtf";

// The 8 well-known tip accounts (also fetchable via getTipAccounts).
const TIP_ACCOUNTS = [
  "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5",
  "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe",
  "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY",
  "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
  "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh",
  "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt",
  "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL",
  "3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT",
];

/** Pick a tip from the live distribution (50th–75th percentile), min 1000 lamports. */
async function getTipLamports(): Promise<number> {
  try {
    const res = await fetch(`${BLOCK_ENGINE}/api/v1/bundles/tip_floor`);
    const [floor] = (await res.json()) as any[];
    // tip_floor values are in SOL; use the 75th percentile as a competitive tip.
    const sol = floor?.landed_tips_75th_percentile ?? 0.0001;
    return Math.max(Math.floor(sol * 1e9), 1_000);
  } catch {
    return 100_000; // fallback if tip_floor is unreachable
  }
}

async function jitoRpc(method: string, params: unknown[]): Promise<any> {
  const res = await fetch(`${BLOCK_ENGINE}/api/v1/bundles`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json: any = await res.json();
  if (json.error) throw new Error(`${method}: ${JSON.stringify(json.error)}`);
  return json.result;
}

async function main() {
  const payer = Keypair.generate(); // replace with funded keypair
  const { blockhash } = await connection.getLatestBlockhash("finalized");

  const tipLamports = await getTipLamports();
  const tipAccount = new PublicKey(
    TIP_ACCOUNTS[Math.floor(Date.now()) % TIP_ACCOUNTS.length], // rotate accounts
  );

  // Transaction 1: your real work (a transfer here as a stand-in).
  const tx1 = new VersionedTransaction(
    new TransactionMessage({
      payerKey: payer.publicKey,
      recentBlockhash: blockhash,
      instructions: [
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: Keypair.generate().publicKey,
          lamports: 1_000,
        }),
      ],
    }).compileToV0Message(),
  );
  tx1.sign([payer]);

  // Transaction 2 (LAST): the tip. Keep the tip account out of any ALT.
  const tipTx = new VersionedTransaction(
    new TransactionMessage({
      payerKey: payer.publicKey,
      recentBlockhash: blockhash,
      instructions: [
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: tipAccount,
          lamports: tipLamports,
        }),
      ],
    }).compileToV0Message(),
  );
  tipTx.sign([payer]);

  // base64-encode each signed transaction.
  const encoded = [tx1, tipTx].map((t) => Buffer.from(t.serialize()).toString("base64"));

  console.log(`submitting bundle (tip=${tipLamports} lamports)`);
  const bundleId: string = await jitoRpc("sendBundle", [
    encoded,
    { encoding: "base64" },
  ]);
  console.log("bundleId:", bundleId);

  // Poll in-flight status (5-minute window), then landed status.
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    const inflight = await jitoRpc("getInflightBundleStatuses", [[bundleId]]);
    const status = inflight?.value?.[0]?.status;
    console.log(`status: ${status}`);
    if (status === "Landed") {
      const landed = await jitoRpc("getBundleStatuses", [[bundleId]]);
      console.log("landed in slot:", landed?.value?.[0]?.slot);
      return;
    }
    if (status === "Failed") throw new Error("bundle failed (dropped from auction)");
  }
  throw new Error("bundle did not land in time — raise the tip and retry");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
