/**
 * jito-bundle-kit.ts  (@solana/kit / web3.js v2)
 *
 * v2 equivalent of ../jito-bundle.ts: build & sign two transactions with kit,
 * base64-encode them, and submit as an atomic Jito bundle. The tip goes in the
 * LAST transaction. The Jito REST/JSON-RPC part is identical to v1.
 *
 * Run: RPC_URL=... npx tsx examples/kit-v2/jito-bundle-kit.ts
 * Deps: @solana/kit @solana-program/system
 */
import {
  address,
  appendTransactionMessageInstruction,
  createSolanaRpc,
  createTransactionMessage,
  generateKeyPairSigner,
  getBase64EncodedWireTransaction,
  lamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";

const rpc = createSolanaRpc(process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com");
const BLOCK_ENGINE = "https://mainnet.block-engine.jito.wtf";

const TIP_ACCOUNTS = [
  "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5",
  "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe",
  "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY",
  "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
  "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh",
  "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt",
  "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL",
  "3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT",
] as const;

async function getTipLamports(): Promise<bigint> {
  try {
    const res = await fetch(`${BLOCK_ENGINE}/api/v1/bundles/tip_floor`);
    const [floor] = (await res.json()) as any[];
    const sol = floor?.landed_tips_75th_percentile ?? 0.0001;
    return BigInt(Math.max(Math.floor(sol * 1e9), 1_000));
  } catch {
    return 100_000n;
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
  const payer = await generateKeyPairSigner(); // replace with a funded signer
  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: "finalized" }).send();

  const tip = await getTipLamports();
  const tipAccount = address(TIP_ACCOUNTS[Math.floor(Date.now()) % TIP_ACCOUNTS.length]);

  // Tx 1: the real work (a transfer stand-in).
  const tx1Message = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(payer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
    (tx) =>
      appendTransactionMessageInstruction(
        getTransferSolInstruction({
          amount: lamports(1_000n),
          destination: (address(TIP_ACCOUNTS[0])), // any account; placeholder
          source: payer,
        }),
        tx,
      ),
  );

  // Tx 2 (LAST): the Jito tip. Keep the tip account out of any lookup table.
  const tipMessage = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(payer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
    (tx) =>
      appendTransactionMessageInstruction(
        getTransferSolInstruction({ amount: lamports(tip), destination: tipAccount, source: payer }),
        tx,
      ),
  );

  const [signed1, signedTip] = await Promise.all([
    signTransactionMessageWithSigners(tx1Message),
    signTransactionMessageWithSigners(tipMessage),
  ]);

  // base64 wire encoding (recommended over base58).
  const encoded = [getBase64EncodedWireTransaction(signed1), getBase64EncodedWireTransaction(signedTip)];

  console.log(`submitting bundle (tip=${tip} lamports)`);
  const bundleId: string = await jitoRpc("sendBundle", [encoded, { encoding: "base64" }]);
  console.log("bundleId:", bundleId);

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    const inflight = await jitoRpc("getInflightBundleStatuses", [[bundleId]]);
    const status = inflight?.value?.[0]?.status;
    console.log(`status: ${status}`);
    if (status === "Landed") return;
    if (status === "Failed") throw new Error("bundle failed (dropped from auction)");
  }
  throw new Error("bundle did not land in time — raise the tip and retry");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
