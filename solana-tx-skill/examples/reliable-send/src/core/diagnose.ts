/**
 * "Why didn't it land?" — the checklist.md Part 2 decision tree as a pure function.
 * Feed it whatever signals you have; get back a structured diagnosis.
 * No network. The tx-doctor CLI (../../bin/tx-doctor.ts) gathers the signals
 * from RPC and runs this.
 */

export type Category = "transient" | "deterministic" | "config" | "unknown";

export interface DiagnosisInput {
  signature?: string;
  /** Error thrown by the send call itself (string form). */
  sendError?: string;
  /** confirmationStatus from getSignatureStatuses, if any. */
  confirmationStatus?: "processed" | "confirmed" | "finalized" | null;
  /** On-chain execution error (the `err` field), if the tx landed and failed. */
  onChainErr?: unknown;
  /** Program logs, if available. */
  logs?: string[];
  requestedCu?: number;
  unitsConsumed?: number;
  /** Blockhash lifetime bound and the chain height observed at give-up. */
  lastValidBlockHeight?: number;
  currentBlockHeight?: number;
  preflightSkipped?: boolean;
  /** Whether the build path simulated before sending. */
  simulatedBeforeSend?: boolean;
  /** Whether retries re-sent the SAME signed tx (true) or rebuilt each time (false). */
  reSentSameTx?: boolean;
}

export interface Diagnosis {
  category: Category;
  symptom: string;
  rootCause: string;
  fix: string;
  /** Which skill file to read for the fix. */
  skillRef: string;
}

const ERR = (d: Diagnosis) => d;

function errString(x: unknown): string {
  if (typeof x === "string") return x;
  try {
    return JSON.stringify(x);
  } catch {
    return String(x);
  }
}

/** Run the decision tree. Order matters: most specific signals first. */
export function diagnose(input: DiagnosisInput): Diagnosis {
  const send = (input.sendError ?? "").toLowerCase();
  const onChain = input.onChainErr != null ? errString(input.onChainErr).toLowerCase() : "";
  const logsBlob = (input.logs ?? []).join("\n").toLowerCase();

  // E. Compute budget exceeded (can appear in send error, on-chain err, or logs)
  if (
    /computebudgetexceeded|exceeded.*compute|compute.*exceed/.test(send + onChain + logsBlob)
  ) {
    return ERR({
      category: "config",
      symptom: "Transaction exceeded its compute budget.",
      rootCause: "CU limit too low for the instructions executed.",
      fix: "Estimate CU from simulation and request estimate × ~1.1 (floored), not a constant.",
      skillRef: "compute-budget.md",
    });
  }

  // D. Transaction too large
  if (/too large|transaction size|exceeds.*1232|packet too large/.test(send + onChain)) {
    return ERR({
      category: "config",
      symptom: "Transaction too large (over 1,232 bytes).",
      rootCause: "Too many accounts/instructions inlined.",
      fix: "Use a v0 transaction and move accounts into an Address Lookup Table.",
      skillRef: "versioned-tx-luts.md",
    });
  }

  // A. Send threw / preflight failure → deterministic program error
  if (
    /preflight|instructionerror|custom program error|custom\":|0x[0-9a-f]+|insufficient/.test(send)
  ) {
    if (/insufficient/.test(send)) {
      return ERR({
        category: "deterministic",
        symptom: "Send rejected: insufficient funds.",
        rootCause: "Fee payer lacks SOL for fee and/or rent.",
        fix: "Fund the fee payer. Do not retry until funded.",
        skillRef: "sending-and-confirming.md",
      });
    }
    return ERR({
      category: "deterministic",
      symptom: "Preflight / program error at send time.",
      rootCause: "A program or account precondition failed — deterministic.",
      fix: "Decode the InstructionError/Custom code against the IDL, fix the inputs, and STOP retrying.",
      skillRef: "simulation.md",
    });
  }

  // C. Landed but failed on-chain
  if (
    (input.confirmationStatus === "confirmed" || input.confirmationStatus === "finalized") &&
    input.onChainErr != null
  ) {
    const extra =
      input.simulatedBeforeSend === false || input.preflightSkipped === true
        ? " You skipped preflight without simulating — add simulation so this is caught before broadcast."
        : "";
    return ERR({
      category: "deterministic",
      symptom: "Transaction landed and then failed (you paid the fee).",
      rootCause: "Program rejected the transaction during execution.",
      fix: `Decode the InstructionError/Custom code and fix the inputs.${extra}`,
      skillRef: "simulation.md",
    });
  }

  // B. Got a signature, never confirmed → expiry / under-bid / contention
  const neverConfirmed =
    input.signature != null &&
    (input.confirmationStatus == null || input.confirmationStatus === "processed") &&
    input.onChainErr == null;

  if (neverConfirmed) {
    if (
      input.lastValidBlockHeight != null &&
      input.currentBlockHeight != null &&
      input.currentBlockHeight > input.lastValidBlockHeight
    ) {
      return ERR({
        category: "transient",
        symptom: "Signature produced but blockhash expired before it landed.",
        rootCause: "Transaction outlived its blockhash window without landing.",
        fix: "Rebuild with a fresh blockhash and retry, raising the priority fee. If on a hot account, switch to a Jito tip/bundle.",
        skillRef: "sending-and-confirming.md",
      });
    }
    if (input.reSentSameTx === false) {
      return ERR({
        category: "transient",
        symptom: "Signature produced but dropped (sent once, evicted from mempool).",
        rootCause: "Not re-broadcasting; RPC nodes drop transactions from the mempool.",
        fix: "Re-send the SAME signed bytes on a ~2s interval until confirmed or blockhash expires.",
        skillRef: "sending-and-confirming.md",
      });
    }
    return ERR({
      category: "transient",
      symptom: "Signature produced but not yet confirmed.",
      rootCause: "Likely under-bid for the writable accounts touched, or still in flight.",
      fix: "Re-estimate the priority fee scoped to writable accounts; if contended, use Jito. Keep re-sending within the window.",
      skillRef: "priority-fees.md",
    });
  }

  // F. Overpayment signal (not a failure, but worth flagging)
  if (
    input.requestedCu != null &&
    input.unitsConsumed != null &&
    input.unitsConsumed > 0 &&
    input.requestedCu / input.unitsConsumed > 1.5
  ) {
    return ERR({
      category: "config",
      symptom: "Transaction landed but is over-budgeted (overpaying priority fee).",
      rootCause: `Requested ${input.requestedCu} CU but used ${input.unitsConsumed}.`,
      fix: "Tighten the CU limit toward used × ~1.1.",
      skillRef: "compute-budget.md",
    });
  }

  // Network/timeout send error → transient
  if (/timeout|econn|network|fetch failed|503|429/.test(send)) {
    return ERR({
      category: "transient",
      symptom: "Send failed with a network/transport error.",
      rootCause: "RPC transport issue.",
      fix: "Retry the send; add multi-RPC failover for high-stakes paths.",
      skillRef: "sending-and-confirming.md",
    });
  }

  return ERR({
    category: "unknown",
    symptom: "Insufficient signals to classify.",
    rootCause: "Need more diagnostic data.",
    fix: "Collect: signature, raw err, logs, requested vs used CU, blockhash + lastValidBlockHeight, writable accounts, whether preflight was skipped.",
    skillRef: "checklist.md",
  });
}
