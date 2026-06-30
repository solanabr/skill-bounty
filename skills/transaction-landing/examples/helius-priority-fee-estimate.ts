/**
 * helius-priority-fee-estimate.ts
 *
 * Use the Helius Priority Fee API (getPriorityFeeEstimate) to get a tuned
 * micro-lamport/CU price that blends the global and local (per-account) fee
 * markets, then apply it to a transaction.
 *
 * Run: HELIUS_API_KEY=... npx tsx helius-priority-fee-estimate.ts
 * Deps: @solana/web3.js
 */
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

const API_KEY = process.env.HELIUS_API_KEY;
if (!API_KEY) throw new Error("set HELIUS_API_KEY");

const HELIUS_RPC = `https://mainnet.helius-rpc.com/?api-key=${API_KEY}`;
const connection = new Connection(HELIUS_RPC, "confirmed");

type PriorityLevel = "Min" | "Low" | "Medium" | "High" | "VeryHigh" | "UnsafeMax";

/**
 * Ask Helius for a fee estimate for a fully-built, serialized transaction.
 * Passing the transaction (vs. raw account keys) yields the most accurate
 * estimate because Helius can inspect every writable account.
 */
async function getHeliusPriorityFee(
  serializedTxBase58: string,
  priorityLevel: PriorityLevel = "High",
): Promise<number> {
  const res = await fetch(HELIUS_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "1",
      method: "getPriorityFeeEstimate",
      params: [
        {
          transaction: serializedTxBase58,
          options: { priorityLevel, recommended: false },
        },
      ],
    }),
  });
  const json: any = await res.json();
  if (json.error) throw new Error(JSON.stringify(json.error));
  // priorityFeeEstimate is in micro-lamports per compute unit.
  return Math.ceil(json.result.priorityFeeEstimate);
}

async function main() {
  const payer = Keypair.generate(); // replace with funded keypair
  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("finalized");

  const ix = SystemProgram.transfer({
    fromPubkey: payer.publicKey,
    toPubkey: Keypair.generate().publicKey,
    lamports: 1_000,
  });

  // Build a draft (with a placeholder price) so Helius can read the accounts.
  const draftMsg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }), ix],
  }).compileToV0Message();
  const draftTx = new VersionedTransaction(draftMsg);
  draftTx.sign([payer]);

  // Helius expects a base58 (default) or base64 serialized transaction.
  const bs58 = (await import("bs58")).default;
  const serialized = bs58.encode(draftTx.serialize());

  const microLamports = await getHeliusPriorityFee(serialized, "High");
  console.log(`Helius priority fee: ${microLamports} µLamports/CU`);

  // Rebuild with the real price + a simulated CU limit, then send.
  const finalMsg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 30_000 }), // size via simulation in real use
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports }),
      ix,
    ],
  }).compileToV0Message();
  const tx = new VersionedTransaction(finalMsg);
  tx.sign([payer]);

  const sig = await connection.sendTransaction(tx, { skipPreflight: true, maxRetries: 0 });
  await connection.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    "confirmed",
  );
  console.log("confirmed:", sig);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
