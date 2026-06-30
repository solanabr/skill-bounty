/**
 * reliableSend — the canonical "make it land" pipeline as a drop-in primitive.
 * Implements the standard pipeline from skill/SKILL.md using @solana/kit.
 *
 * Pure decision logic (CU sizing, fee clamping) is delegated to ./core, which
 * is unit-tested. This file wires those into Kit's transaction API.
 *
 * Reference implementation: adapt RPC URLs, signer, and fee source to your app.
 */
import {
  appendTransactionMessageInstructions,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getComputeUnitEstimateForTransactionMessageFactory,
  getSignatureFromTransaction,
  pipe,
  prependTransactionMessageInstructions,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Blockhash,
  type IInstruction,
  type Signature,
  type TransactionSigner,
} from "@solana/kit";
import {
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
} from "@solana-program/compute-budget";
import { sizeComputeUnits } from "./core/computeBudget.js";
import { clampPriorityFee, stepUpFee, type FeeBounds } from "./core/feeOracle.js";

export class BlockhashExpiredError extends Error {
  constructor(public readonly signature: Signature) {
    super(`Blockhash expired before ${signature} landed`);
  }
}
export class ProgramFailureError extends Error {}

export interface ReliableSendConfig {
  rpcUrl: string;
  feePayer: TransactionSigner;
  /** Build your program instructions. Called once per rebuild attempt. */
  buildInstructions: () => Promise<IInstruction[]> | IInstruction[];
  /** Raw priority fee (micro-lamports/CU) from an oracle; will be clamped. */
  priorityFeeRaw: number;
  feeBounds: FeeBounds;
  cuHeadroom?: number;
  maxAttempts?: number;
  /** Re-broadcast interval (ms) within a blockhash window. */
  rebroadcastMs?: number;
  commitment?: "confirmed" | "finalized";
}

/** One blockhash window: build → simulate → budget → sign → re-broadcast until confirmed/expired. */
async function attemptOnce(
  rpc: ReturnType<typeof createSolanaRpc>,
  cfg: ReliableSendConfig,
  attempt: number,
): Promise<Signature> {
  const commitment = cfg.commitment ?? "confirmed";
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

  const instructions = await cfg.buildInstructions();

  // Build WITHOUT budget instructions first → accurate CU estimate.
  const baseMessage = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(cfg.feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );

  const estimateCu = getComputeUnitEstimateForTransactionMessageFactory({ rpc });
  const rawEstimate = await estimateCu(baseMessage);
  const cuLimit = sizeComputeUnits(Number(rawEstimate), { headroom: cfg.cuHeadroom });

  // Step the fee up on later attempts, always under the ceiling.
  const basePrice = clampPriorityFee(cfg.priorityFeeRaw, cfg.feeBounds);
  const cuPrice = stepUpFee(basePrice, attempt, cfg.feeBounds);

  const finalMessage = prependTransactionMessageInstructions(
    [
      getSetComputeUnitLimitInstruction({ units: cuLimit }),
      getSetComputeUnitPriceInstruction({ microLamports: BigInt(cuPrice) }),
    ],
    baseMessage,
  );

  const signedTx = await signTransactionMessageWithSigners(finalMessage);
  const signature = getSignatureFromTransaction(signedTx);
  const wire = getBase64EncodedWireTransaction(signedTx);

  // We simulated via the CU estimate, so skipPreflight is safe; we own retries.
  const send = () =>
    rpc
      .sendTransaction(wire, {
        encoding: "base64",
        skipPreflight: true,
        maxRetries: 0n,
        preflightCommitment: commitment,
      })
      .send()
      .catch(() => undefined);

  await send();
  const timer = setInterval(() => void send(), cfg.rebroadcastMs ?? 2000);
  try {
    for (;;) {
      const { value } = await rpc.getSignatureStatuses([signature]).send();
      const status = value[0];
      if (
        status?.confirmationStatus === "confirmed" ||
        status?.confirmationStatus === "finalized"
      ) {
        if (status.err) throw new ProgramFailureError(JSON.stringify(status.err));
        return signature;
      }
      const height = await rpc.getBlockHeight({ commitment }).send();
      if (height > latestBlockhash.lastValidBlockHeight) {
        throw new BlockhashExpiredError(signature);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  } finally {
    clearInterval(timer);
  }
}

/** Outer loop: rebuild + retry on expiry; STOP on deterministic program failure. */
export async function reliableSend(cfg: ReliableSendConfig): Promise<Signature> {
  const rpc = createSolanaRpc(cfg.rpcUrl);
  const maxAttempts = cfg.maxAttempts ?? 5;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await attemptOnce(rpc, cfg, attempt);
    } catch (e) {
      if (e instanceof ProgramFailureError) throw e; // deterministic → don't retry
      if (e instanceof BlockhashExpiredError) {
        lastErr = e;
        continue; // rebuild with a fresh blockhash + stepped fee
      }
      throw e; // unexpected
    }
  }
  throw new Error(`reliableSend: exhausted ${maxAttempts} attempts. Last: ${String(lastErr)}`);
}
