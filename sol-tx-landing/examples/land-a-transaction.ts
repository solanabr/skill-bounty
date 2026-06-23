/**
 * Runnable demo of this skill's "Default recipe" (see ../solana-tx-landing/SKILL.md), run against devnet
 * with throwaway keypairs and trivial amounts - safe to run repeatedly, costs nothing real.
 *
 * Sends the SAME transfer two ways and prints what each path actually did:
 *   1. naive - no compute budget instructions, no simulation, fixed-timeout confirmation
 *   2. optimized - simulate -> size CU from real usage -> live fee estimate -> fresh blockhash
 *                  -> confirm bounded by lastValidBlockHeight
 *
 * On a quiet devnet both will likely "succeed" - the point isn't to manufacture a failure, it's
 * to show the optimized path's CU/fee numbers are real, measured values (not placeholders), and
 * that its confirmation logic is actually correct (bounded by real expiry) rather than a guess.
 *
 * Run: npm install && npm run demo
 */
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionMessage,
  VersionedTransaction,
  ComputeBudgetProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";

const RPC_URL = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const MAX_PRIORITY_FEE_MICROLAMPORTS = 50_000; // explicit ceiling, see priority-fees.md
const connection = new Connection(RPC_URL, "confirmed");

function loadOrGeneratePayer(): Keypair {
  const secret = process.env.PAYER_SECRET_KEY;
  if (secret) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret)));
  }
  return Keypair.generate();
}

async function ensureFunded(payer: Keypair) {
  const balance = await connection.getBalance(payer.publicKey);
  if (balance >= 0.01 * LAMPORTS_PER_SOL) return;

  if (process.env.PAYER_SECRET_KEY) {
    throw new Error(
      `Provided PAYER_SECRET_KEY has insufficient devnet balance (${balance} lamports). Fund it at https://faucet.solana.com first.`
    );
  }

  console.log("Requesting devnet airdrop...");
  // The public devnet faucet is IP-rate-limited and frequently returns 429/"Internal error" - // this is a real, common flakiness, not a bug in this script. Retry with backoff, then fail
  // with an actionable message instead of a raw stack trace.
  const delaysMs = [500, 2000, 5000];
  for (let attempt = 0; attempt <= delaysMs.length; attempt++) {
    try {
      const sig = await connection.requestAirdrop(payer.publicKey, 1 * LAMPORTS_PER_SOL);
      await connection.confirmTransaction(sig, "confirmed");
      return;
    } catch (err) {
      if (attempt === delaysMs.length) {
        throw new Error(
          "Devnet airdrop failed after retries (the public faucet is commonly IP-rate-limited). " +
            "Get devnet SOL manually at https://faucet.solana.com, then re-run with " +
            "PAYER_SECRET_KEY=\"[1,2,3,...]\" (your funded keypair's secret key as a JSON array) " +
            `set in the environment.\nUnderlying error: ${err}`
        );
      }
      console.log(`  Airdrop attempt ${attempt + 1} failed, retrying in ${delaysMs[attempt]}ms...`);
      await new Promise((r) => setTimeout(r, delaysMs[attempt]));
    }
  }
}

async function sendNaive(payer: Keypair, recipient: PublicKey) {
  const start = Date.now();
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: recipient, lamports: 1_000 })
  );
  const { blockhash } = await connection.getLatestBlockhash();
  tx.recentBlockhash = blockhash;
  tx.feePayer = payer.publicKey;
  tx.sign(payer);

  const sig = await connection.sendRawTransaction(tx.serialize());

  // ANTI-PATTERN, intentionally: fixed sleep instead of polling against lastValidBlockHeight.
  await new Promise((r) => setTimeout(r, 1500));
  const status = await connection.getSignatureStatus(sig);

  return { signature: sig, ms: Date.now() - start, status: status.value };
}

async function sendOptimized(payer: Keypair, recipient: PublicKey) {
  const start = Date.now();
  const transferIx = SystemProgram.transfer({
    fromPubkey: payer.publicKey,
    toPubkey: recipient,
    lamports: 1_000,
  });

  // 1. Simulate with a generous placeholder CU limit to discover REAL usage.
  const draftMessage = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: (await connection.getLatestBlockhash()).blockhash,
    instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), transferIx],
  }).compileToV0Message();
  const sim = await connection.simulateTransaction(new VersionedTransaction(draftMessage), {
    replaceRecentBlockhash: true,
  });
  if (sim.value.err) throw new Error(`Would fail: ${JSON.stringify(sim.value.err)}`);
  const unitsConsumed = sim.value.unitsConsumed ?? 200;
  const limit = Math.ceil(unitsConsumed * 1.1); // 10% headroom, see compute-budget.md

  // 2. Live fee estimate, scoped to the account we're writing to, with an explicit ceiling.
  const feeSamples = await connection.getRecentPrioritizationFees({
    lockedWritableAccounts: [payer.publicKey],
  });
  const sortedFees = feeSamples.map((f) => f.prioritizationFee).sort((a, b) => a - b);
  const medianFee = sortedFees.length ? sortedFees[Math.floor(sortedFees.length * 0.5)] : 0;
  const price = Math.min(medianFee, MAX_PRIORITY_FEE_MICROLAMPORTS);

  // 3. Fresh blockhash immediately before building the final signed transaction.
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  const message = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units: limit }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: price }),
      transferIx,
    ],
  }).compileToV0Message();
  const tx = new VersionedTransaction(message);
  tx.sign([payer]);

  const sig = await connection.sendTransaction(tx, { skipPreflight: true, maxRetries: 0 });

  // 4. Confirm bounded by the transaction's actual validity window, not a guessed timeout.
  const confirmation = await connection.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    "confirmed"
  );

  return {
    signature: sig,
    ms: Date.now() - start,
    measuredComputeUnits: unitsConsumed,
    sizedComputeUnitLimit: limit,
    livePriorityFeeMicroLamports: price,
    err: confirmation.value.err,
  };
}

async function main() {
  const payer = loadOrGeneratePayer();
  const recipient = Keypair.generate().publicKey;
  await ensureFunded(payer);

  console.log("=== Naive send (no CU/fee sizing, fixed-timeout confirmation) ===");
  console.log(await sendNaive(payer, recipient));

  console.log("\n=== Optimized send (simulate -> size CU -> live fee -> bounded confirmation) ===");
  console.log(await sendOptimized(payer, recipient));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
