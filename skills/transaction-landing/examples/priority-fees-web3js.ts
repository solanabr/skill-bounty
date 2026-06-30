/**
 * priority-fees-web3js.ts
 *
 * Size the compute unit (CU) limit by simulation, attach Compute Budget
 * instructions, and send a versioned transaction with a priority fee.
 *
 * Run: npx tsx priority-fees-web3js.ts
 * Deps: @solana/web3.js
 */
import {
  Connection,
  ComputeBudgetProgram,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

const RPC_URL = process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com";
const connection = new Connection(RPC_URL, "confirmed");

/**
 * Estimate a priority fee (micro-lamports per CU) from the native RPC, using a
 * high percentile of recent fees over the accounts this tx writes to.
 */
async function estimatePriorityFee(writableAccounts: PublicKey[]): Promise<number> {
  const recent = await connection.getRecentPrioritizationFees({
    lockedWritableAccounts: writableAccounts,
  });
  const fees = recent
    .map((r) => r.prioritizationFee)
    .filter((f) => f > 0)
    .sort((a, b) => a - b);
  if (fees.length === 0) return 10_000; // sane floor when the network is idle
  const p75 = fees[Math.floor(fees.length * 0.75)];
  return Math.max(p75, 1_000);
}

async function main() {
  const payer = Keypair.generate(); // replace with your funded keypair
  const recipient = Keypair.generate().publicKey;

  const transferIx = SystemProgram.transfer({
    fromPubkey: payer.publicKey,
    toPubkey: recipient,
    lamports: 1_000,
  });

  // 1) Build a draft tx WITHOUT a CU limit so simulation reports true usage.
  const writable = [payer.publicKey, recipient];
  const priorityFee = await estimatePriorityFee(writable);

  let { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("finalized");

  const draftMsg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
      transferIx,
    ],
  }).compileToV0Message();
  const draftTx = new VersionedTransaction(draftMsg);

  // 2) Simulate to read real CU consumption, add a 10% margin.
  const sim = await connection.simulateTransaction(draftTx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (sim.value.err) throw new Error(`simulation failed: ${JSON.stringify(sim.value.err)}`);
  const units = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.1);

  // 3) Rebuild with an accurate CU limit (order: limit, then price, then ixs).
  const finalMsg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
      transferIx,
    ],
  }).compileToV0Message();
  const tx = new VersionedTransaction(finalMsg);
  tx.sign([payer]);

  console.log(`CU limit=${units}  priorityFee=${priorityFee} µLamports/CU`);
  console.log(`est. priority cost = ${(units * priorityFee) / 1e6} lamports`);

  const sig = await connection.sendTransaction(tx, {
    skipPreflight: true,
    maxRetries: 0,
  });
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
