/**
 * Reputation attestation — the registry-ready EVIDENCE artifact.
 *
 * The Solana Agent Registry / SAID Protocol provide identity and self-reported or aggregated reputation;
 * none compute outcome-grounded calibration. This skill produces exactly the evidence such a registry
 * could consume: a single, canonical, hash-anchored record binding an agent's tamper-evident ledger head
 * to its calibration over REAL outcomes.
 *
 * Scope (honest): this builds and self-hashes the attestation. It does NOT push on-chain. The Reputation
 * Registry's writable interface (program id + IDL + instruction args) is not verified to current from a
 * primary source, so — per the no-fabrication / verify-before-depending rule — the on-chain push stays
 * roadmap rather than shipping a guessed instruction. The `attestationId` (sha256 of the canonical body)
 * is a self-addressing identifier: anyone can recompute it to confirm the evidence was not altered.
 *
 * Pure: only `canonicalize` + Node `crypto`. No network, no clock beyond the caller-supplied timestamp.
 */

import { createHash } from "node:crypto";
import { canonicalize } from "./canonical.js";
import { headHash, type LedgerEntry } from "./ledger.js";
import type { CalibrationReport } from "./calibration.js";

export interface ReputationAttestation {
  schema: "agent-accountability/reputation-attestation@1";
  agentId: string;
  /** Tamper-evident commitment over the agent's entire decision history (headHash of the chain). */
  chainHead: string;
  entryCount: number;
  /** Calibration over REAL resolved outcomes — the part registries don't compute themselves. */
  calibration: {
    n: number;
    brierAgent: number;
    brierSkillScore: number;
    hitRate: number;
    /** Number of decisions with real decision-time market prices. */
    nMarket: number;
    /** Present only when decision-time prices were available; null otherwise (never fabricated). */
    edgeOverMarket: number | null;
    marketMetricsAvailable: boolean;
  };
  /** Where the outcomes came from, so a consumer can trust the calibration's grounding. */
  outcomes: { source: string; resolvedMarkets: number };
  /** Caller-supplied ISO timestamp (kept explicit so the artifact stays a pure function of its inputs). */
  producedAt: string;
}

export interface SignedAttestation extends ReputationAttestation {
  /** sha256 over the canonical attestation body — a self-addressing id; recompute to verify integrity. */
  attestationId: string;
}

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function buildAttestation(args: {
  agentId: string;
  chain: readonly LedgerEntry[];
  report: CalibrationReport;
  outcomes: { source: string; resolvedMarkets: number };
  producedAt: string;
}): SignedAttestation {
  const body: ReputationAttestation = {
    schema: "agent-accountability/reputation-attestation@1",
    agentId: args.agentId,
    chainHead: headHash(args.chain),
    entryCount: args.chain.length,
    calibration: {
      n: args.report.n,
      brierAgent: args.report.brierAgent,
      brierSkillScore: args.report.brierSkillScore,
      hitRate: args.report.hitRate,
      nMarket: args.report.nMarket,
      edgeOverMarket: args.report.edgeOverMarket,
      marketMetricsAvailable: args.report.marketMetricsAvailable,
    },
    outcomes: args.outcomes,
    producedAt: args.producedAt,
  };
  return { ...body, attestationId: sha256Hex(canonicalize(body as unknown)) };
}

/** Recompute the id over the body and confirm it matches — proves the evidence was not altered. */
export function verifyAttestation(att: SignedAttestation): { ok: boolean; expected: string } {
  const { attestationId, ...body } = att;
  const expected = sha256Hex(canonicalize(body as unknown));
  return { ok: expected === attestationId, expected };
}
