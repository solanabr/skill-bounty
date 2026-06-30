/**
 * Policy enforcement.
 *
 * Takes the static analysis (and, when available, the simulation) and applies
 * the caller's {@link Policy}: spending caps, recipient/program allowlists, and
 * whether delegations / authority changes / account closes are hard blocks.
 * Policy findings carry `critical` severity where the policy says "stop", which
 * the verdict step turns into a BLOCK.
 */

import type { Finding, Policy, SimulationResult } from "./types.js";
import type { StaticAnalysis } from "./analyzer.js";
import { KNOWN_SAFE_PROGRAMS } from "./programs.js";

const DEFAULTS = {
  allowUnverifiedPrograms: false,
  blockOnDelegation: true,
  blockOnAccountClose: true,
} as const;

export function applyPolicy(
  analysis: StaticAnalysis,
  policy: Policy,
  simulation?: SimulationResult,
): Finding[] {
  const findings: Finding[] = [];
  const opts = { ...DEFAULTS, ...policy };
  const recipientAllow = policy.recipientAllowlist
    ? new Set(policy.recipientAllowlist)
    : null;
  const programAllow = new Set([
    ...KNOWN_SAFE_PROGRAMS,
    ...(policy.programAllowlist ?? []),
  ]);

  // 1. Unverified program policy: escalate or relax the analyzer's WARN.
  if (!opts.allowUnverifiedPrograms) {
    for (const program of analysis.programsInvoked) {
      if (!programAllow.has(program) && program !== "__unresolved__") {
        findings.push({
          code: "POLICY_UNVERIFIED_PROGRAM",
          severity: "critical",
          message: `Program ${program} is not in the allowlist and allowUnverifiedPrograms is false. Blocking. Add it to programAllowlist if you trust it.`,
          data: { programId: program },
        });
      }
    }
  }

  // 2. Spending cap on native SOL leaving the owner.
  if (policy.maxLamportsOut !== undefined) {
    const simOut =
      simulation && simulation.ownerLamportDelta !== null && simulation.ownerLamportDelta < 0
        ? -simulation.ownerLamportDelta
        : 0;
    const observed = Math.max(analysis.staticLamportsOut, simOut);
    if (observed > policy.maxLamportsOut) {
      findings.push({
        code: "POLICY_CAP_EXCEEDED",
        severity: "critical",
        message: `Transaction moves ${observed} lamports out of the owner account, over the cap of ${policy.maxLamportsOut}. Blocking.`,
        data: { observed, cap: policy.maxLamportsOut, source: simOut > analysis.staticLamportsOut ? "simulation" : "static" },
      });
    }
  }

  // 3. Recipient allowlist for value-moving actions.
  if (recipientAllow) {
    for (const { ix, action } of analysis.actions) {
      const isOutflow =
        action.kind === "sol_transfer" || action.kind === "token_transfer";
      if (!isOutflow || !action.target) continue;
      if (!recipientAllow.has(action.target)) {
        findings.push({
          code: "POLICY_RECIPIENT_NOT_ALLOWED",
          severity: "critical",
          message: `Instruction ${ix} sends funds to ${action.target}, which is not in the recipient allowlist. Blocking.`,
          ix,
          data: { recipient: action.target },
        });
      }
    }
  }

  // 4. Delegation / authority handover hard blocks.
  for (const { ix, action } of analysis.actions) {
    if (
      opts.blockOnDelegation &&
      (action.kind === "token_approve" || action.kind === "token_set_authority" || action.kind === "system_assign")
    ) {
      findings.push({
        code: "POLICY_DELEGATION_BLOCKED",
        severity: "critical",
        message: `Instruction ${ix} (${action.kind}) hands authority or delegation to another party; blockOnDelegation is on. Blocking.`,
        ix,
        data: { kind: action.kind },
      });
    }
    if (opts.blockOnAccountClose && action.kind === "token_close_account") {
      findings.push({
        code: "POLICY_ACCOUNT_CLOSE_BLOCKED",
        severity: "critical",
        message: `Instruction ${ix} closes a token account; blockOnAccountClose is on. Blocking.`,
        ix,
        data: { account: action.source },
      });
    }
  }

  return findings;
}
