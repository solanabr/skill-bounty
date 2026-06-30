/**
 * solana-tx-guard — pre-sign transaction safety guardrails for AI agents.
 *
 * Public API. The one function an agent needs is {@link guard}: hand it a
 * transaction (and optionally a policy + RPC connection) BEFORE signing, and it
 * returns a SAFE / WARN / BLOCK verdict with explained findings.
 *
 * @example
 * ```ts
 * import { guard } from "solana-tx-guard";
 *
 * const result = await guard(tx, {
 *   connection,
 *   policy: {
 *     ownerPubkey: wallet.publicKey.toBase58(),
 *     maxLamportsOut: 0.5 * 1e9,
 *     recipientAllowlist: [treasury.toBase58()],
 *   },
 * });
 * if (result.verdict === "BLOCK") throw new Error("tx-guard blocked: " + result.findings[0]?.message);
 * if (result.verdict === "SAFE") await wallet.signAndSend(tx);
 * ```
 */

import {
  Connection,
  PublicKey,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import type { Finding, GuardResult, Policy, SimulationResult } from "./types.js";
import { analyzeStatic } from "./analyzer.js";
import { applyPolicy } from "./policy.js";
import { simulateAndDiff, type SimulatorConnection } from "./simulate.js";
import { sortFindings, verdictFromFindings } from "./verdict.js";

export type {
  Finding,
  GuardResult,
  Policy,
  Severity,
  Verdict,
  SimulationResult,
} from "./types.js";
export { analyzeStatic, normalize } from "./analyzer.js";
export { applyPolicy } from "./policy.js";
export { simulateAndDiff } from "./simulate.js";
export { verdictFromFindings } from "./verdict.js";
export {
  decodeInstruction,
  KNOWN_SAFE_PROGRAMS,
  SYSTEM_PROGRAM,
  TOKEN_PROGRAM,
  TOKEN_2022_PROGRAM,
} from "./programs.js";

export interface GuardOptions {
  policy?: Policy;
  /** RPC connection. When provided, the transaction is also simulated. */
  connection?: Connection | SimulatorConnection;
  /**
   * Owner token accounts to watch during simulation (base58 or PublicKey). The
   * owner's native account is always watched. Provide the ATAs you want diffed.
   */
  ownedTokenAccounts?: (string | PublicKey)[];
}

/**
 * Inspect a transaction and return a verdict. Runs static analysis always, and
 * RPC simulation when a connection is supplied. Never signs or sends anything.
 */
export async function guard(
  tx: Transaction | VersionedTransaction,
  options: GuardOptions = {},
): Promise<GuardResult> {
  const { policy = {}, connection, ownedTokenAccounts = [] } = options;

  const analysis = analyzeStatic(tx, policy.ownerPubkey);
  const findings: Finding[] = [...analysis.findings];

  let simulation: SimulationResult | undefined;
  let simulated = false;

  if (connection && policy.ownerPubkey) {
    const versioned = toVersioned(tx);
    if (versioned) {
      const owner = new PublicKey(policy.ownerPubkey);
      const tokenAccts = ownedTokenAccounts.map((a) =>
        a instanceof PublicKey ? a : new PublicKey(a),
      );
      const { result, findings: simFindings } = await simulateAndDiff(
        connection,
        versioned,
        owner,
        tokenAccts,
      );
      simulation = result;
      simulated = true;
      findings.push(...simFindings);
    } else {
      findings.push({
        code: "SIM_SKIPPED_LEGACY_UNSIGNED",
        severity: "info",
        message:
          "Legacy transaction could not be converted for simulation (needs a recent blockhash + fee payer). Static analysis still applied.",
      });
    }
  } else if (connection && !policy.ownerPubkey) {
    findings.push({
      code: "SIM_SKIPPED_NO_OWNER",
      severity: "info",
      message: "Simulation skipped: set policy.ownerPubkey so balance changes can be attributed to the owner.",
    });
  }

  // Policy runs last so it can see simulation results (e.g. cap vs simulated outflow).
  findings.push(...applyPolicy(analysis, policy, simulation));

  const ordered = sortFindings(findings);
  return {
    verdict: verdictFromFindings(ordered),
    findings: ordered,
    simulated,
    simulation,
    summary: {
      programsInvoked: analysis.programsInvoked,
      staticLamportsOut: analysis.staticLamportsOut,
      instructionCount: analysis.instructions.length,
      usesLookupTables: analysis.usesLookupTables,
    },
  };
}

/** Best-effort conversion to VersionedTransaction for simulation. */
function toVersioned(tx: Transaction | VersionedTransaction): VersionedTransaction | null {
  if (tx instanceof VersionedTransaction) return tx;
  try {
    const message = tx.compileMessage();
    return new VersionedTransaction(message);
  } catch {
    return null;
  }
}
