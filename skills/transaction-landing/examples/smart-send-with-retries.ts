/**
 * smart-send-with-retries.ts
 *
 * Production-grade "smart send": simulate to size the CU limit, attach a
 * dynamic priority fee, broadcast with the RPC's own retries disabled, and
 * MANUALLY rebroadcast every ~2s until the transaction confirms or its
 * blockhash expires. This is far more reliable than relying on `maxRetries`.
 *
 * Reusable: pass your own instructions and signer.
 * Deps: @solana/web3.js
 */
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
} from "@solana/web3.js";

export interface SmartSendOpts {
  connection: Connection;
  payer: Keypair;
  instructions: TransactionInstruction[];
  lookupTables?: AddressLookupTableAccount[];
  /** Override the estimated fee (micro-lamports / CU). */
  priorityFeeMicroLamports?: number;
  /** Hard cap so limit × price can never drain the payer. */
  maxPriorityFeeMicroLamports?: number;
  rebroadcastIntervalMs?: number;
}

async function estimatePriorityFee(
  connection: Connection,
  writable: PublicKey[],
): Promise<number> {
  const recent = await connection.getRecentPrioritizationFees({
    lockedWritableAccounts: writable,
  });
  const fees = recent.map((r) => r.prioritizationFee).filter((f) => f > 0).sort((a, b) => a - b);
  if (!fees.length) return 10_000;
  return Math.max(fees[Math.floor(fees.length * 0.75)], 1_000);
}

export async function smartSend(opts: SmartSendOpts): Promise<string> {
  const {
    connection,
    payer,
    instructions,
    lookupTables = [],
    rebroadcastIntervalMs = 2_000,
    maxPriorityFeeMicroLamports = 1_000_000,
  } = opts;

  const writable = instructions.flatMap((ix) =>
    ix.keys.filter((k) => k.isWritable).map((k) => k.pubkey),
  );
  const priorityFee = Math.min(
    opts.priorityFeeMicroLamports ?? (await estimatePriorityFee(connection, writable)),
    maxPriorityFeeMicroLamports,
  );

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("finalized");

  // Simulate (with price set, placeholder limit) to learn real CU usage.
  const simMsg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
      ...instructions,
    ],
  }).compileToV0Message(lookupTables);
  const simTx = new VersionedTransaction(simMsg);
  const sim = await connection.simulateTransaction(simTx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (sim.value.err) throw new Error(`simulation failed: ${JSON.stringify(sim.value.err)}`);
  const units = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.1);

  // Final transaction.
  const msg = new TransactionMessage({
    payerKey: payer.publicKey,
    recentBlockhash: blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
      ...instructions,
    ],
  }).compileToV0Message(lookupTables);
  const tx = new VersionedTransaction(msg);
  tx.sign([payer]);
  const rawTx = tx.serialize();

  const signature = await connection.sendRawTransaction(rawTx, {
    skipPreflight: true,
    maxRetries: 0,
  });

  // Manual rebroadcast loop until confirmed or blockhash expires.
  while (true) {
    const status = await connection.getSignatureStatuses([signature]);
    const info = status.value[0];
    if (info?.confirmationStatus === "confirmed" || info?.confirmationStatus === "finalized") {
      if (info.err) throw new Error(`tx failed on-chain: ${JSON.stringify(info.err)}`);
      return signature;
    }

    const currentHeight = await connection.getBlockHeight("confirmed");
    if (currentHeight > lastValidBlockHeight) {
      throw new Error(
        `blockhash expired before confirmation (sig ${signature}); ` +
          `check status before re-sending to avoid double execution`,
      );
    }

    // Re-send the SAME signed bytes — same signature, no double-execution risk.
    await connection.sendRawTransaction(rawTx, { skipPreflight: true, maxRetries: 0 });
    await new Promise((r) => setTimeout(r, rebroadcastIntervalMs));
  }
}

// --- usage (runs only when this file is executed directly) ---
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  (async () => {
    const connection = new Connection(
      process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com",
      "confirmed",
    );
    const payer = Keypair.generate(); // replace with funded keypair
    const { SystemProgram } = await import("@solana/web3.js");
    const sig = await smartSend({
      connection,
      payer,
      instructions: [
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: Keypair.generate().publicKey,
          lamports: 1_000,
        }),
      ],
    });
    console.log("confirmed:", sig);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
