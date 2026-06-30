/**
 * priority-fees-kit.ts  (@solana/kit / web3.js v2)
 *
 * v2 equivalent of ../priority-fees-web3js.ts: estimate the compute-unit limit,
 * attach a dynamic priority fee, and send a versioned transaction.
 *
 * Run: RPC_URL=... RPC_WS=... npx tsx examples/kit-v2/priority-fees-kit.ts
 * Deps: @solana/kit @solana-program/system @solana-program/compute-budget
 */
import {
  appendTransactionMessageInstruction,
  appendTransactionMessageInstructions,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  generateKeyPairSigner,
  getComputeUnitEstimateForTransactionMessageFactory,
  getSignatureFromTransaction,
  lamports,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
} from "@solana-program/compute-budget";

const rpc = createSolanaRpc(process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com");
const rpcSubscriptions = createSolanaRpcSubscriptions(
  process.env.RPC_WS ?? "wss://api.mainnet-beta.solana.com",
);

/** Take a high percentile of recent prioritization fees over the writable accounts. */
async function estimatePriorityFee(writable: Parameters<typeof rpc.getRecentPrioritizationFees>[0]) {
  const recent = await rpc.getRecentPrioritizationFees(writable).send();
  const fees = recent
    .map((r) => Number(r.prioritizationFee))
    .filter((f) => f > 0)
    .sort((a, b) => a - b);
  if (fees.length === 0) return 10_000n;
  return BigInt(Math.max(fees[Math.floor(fees.length * 0.75)], 1_000));
}

async function main() {
  const payer = await generateKeyPairSigner(); // replace with a funded signer
  const destination = (await generateKeyPairSigner()).address;

  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: "finalized" }).send();
  const priorityFee = await estimatePriorityFee([payer.address, destination]);

  const transferIx = getTransferSolInstruction({
    amount: lamports(1_000n),
    destination,
    source: payer,
  });

  // 1) Base message (no CU limit yet) to estimate compute usage.
  const baseMessage = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(payer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
    (tx) =>
      appendTransactionMessageInstructions(
        [getSetComputeUnitPriceInstruction({ microLamports: priorityFee }), transferIx],
        tx,
      ),
  );

  const getCuEstimate = getComputeUnitEstimateForTransactionMessageFactory({ rpc });
  const estimatedUnits = await getCuEstimate(baseMessage);
  const units = Math.ceil(estimatedUnits * 1.1); // 10% margin

  // 2) Final message with the sized CU limit prepended.
  const finalMessage = appendTransactionMessageInstruction(
    getSetComputeUnitLimitInstruction({ units }),
    baseMessage,
  );

  console.log(`CU limit=${units}  priorityFee=${priorityFee} µLamports/CU`);

  const signed = await signTransactionMessageWithSigners(finalMessage);
  const signature = getSignatureFromTransaction(signed);

  const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });
  await sendAndConfirm(signed, { commitment: "confirmed" });
  console.log("confirmed:", signature);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
