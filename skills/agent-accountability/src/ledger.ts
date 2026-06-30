/**
 * Hash-chained, append-only decision ledger for autonomous agents.
 *
 * Each entry records a decision BEFORE the agent acts: a conviction (probability), the inputs it used,
 * and a rationale. Every entry commits to the previous entry's hash, so mutating any past entry breaks
 * verification of every entry after it. The chain head can be anchored on-chain (see anchor.ts) to make
 * the whole history tamper-evident against an immutable timestamp.
 *
 * Pure and dependency-free apart from Node's crypto: this is the trust spine and runs anywhere, offline.
 */

import { createHash } from "node:crypto";
import { canonicalize } from "./canonical.js";

/** A single decision the agent commits to before acting. */
export interface Decision {
  /** Stable identifier for the agent making the decision. */
  agentId: string;
  /** What is being decided — e.g. a Jupiter Predict market/event id, or any opaque reference. */
  marketRef: string;
  /** Human-readable question the conviction answers, e.g. "Will BTC close above 100k on 2026-07-01?". */
  question: string;
  /** The side the agent is taking a view on. */
  side: "yes" | "no";
  /** The agent's probability that `side` resolves true. MUST be in [0, 1]. */
  conviction: number;
  /** The evidence the agent used. Arbitrary structured data; serialized canonically. */
  inputs: Record<string, unknown>;
  /** Why the agent reached this conviction. */
  rationale: string;
  /** RFC3339 timestamp the decision was made. */
  decidedAt: string;
  /**
   * Optional: index of an earlier entry this decision supersedes (a public self-correction / reversal).
   * The superseded entry is never removed — the reversal is appended and linked.
   */
  supersedes?: number;
}

/** A committed ledger entry: the decision plus its position in the hash chain. */
export interface LedgerEntry {
  index: number;
  /** Hash of the previous entry, or the genesis constant for index 0. */
  prevHash: string;
  decision: Decision;
  /** sha256 over the canonical form of { index, prevHash, decision }. */
  hash: string;
}

export const GENESIS_PREV_HASH = "0".repeat(64);

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/** Compute the hash an entry must have, given its content. Hash field itself is excluded. */
export function computeEntryHash(parts: { index: number; prevHash: string; decision: Decision }): string {
  return sha256Hex(canonicalize(parts));
}

function assertValidDecision(d: Decision): void {
  if (typeof d.conviction !== "number" || !Number.isFinite(d.conviction)) {
    throw new Error(`Decision.conviction must be a finite number, got ${String(d.conviction)}`);
  }
  if (d.conviction < 0 || d.conviction > 1) {
    throw new Error(`Decision.conviction must be in [0,1], got ${d.conviction}`);
  }
  if (d.side !== "yes" && d.side !== "no") {
    throw new Error(`Decision.side must be "yes" or "no", got ${String(d.side)}`);
  }
}

/** Append a decision to a ledger, returning the new entry. Does not mutate the input array. */
export function appendDecision(chain: readonly LedgerEntry[], decision: Decision): LedgerEntry {
  assertValidDecision(decision);
  if (decision.supersedes !== undefined) {
    if (decision.supersedes < 0 || decision.supersedes >= chain.length) {
      throw new Error(`Decision.supersedes ${decision.supersedes} is out of range [0,${chain.length})`);
    }
  }
  const index = chain.length;
  const prevHash = index === 0 ? GENESIS_PREV_HASH : chain[index - 1]!.hash;
  const hash = computeEntryHash({ index, prevHash, decision });
  return { index, prevHash, decision, hash };
}

export interface VerificationResult {
  ok: boolean;
  /** Index of the first entry that failed verification, or null if the whole chain is intact. */
  brokenAt: number | null;
  reason?: string;
}

/**
 * Verify the full chain: every entry's stored hash must equal the recomputed hash, every prevHash must
 * match the actual previous entry's hash, and indices must be contiguous from 0.
 */
export function verifyChain(chain: readonly LedgerEntry[]): VerificationResult {
  let expectedPrev = GENESIS_PREV_HASH;
  for (let i = 0; i < chain.length; i++) {
    const entry = chain[i]!;
    if (entry.index !== i) {
      return { ok: false, brokenAt: i, reason: `index mismatch: expected ${i}, got ${entry.index}` };
    }
    if (entry.prevHash !== expectedPrev) {
      return { ok: false, brokenAt: i, reason: `prevHash mismatch at entry ${i}` };
    }
    const recomputed = computeEntryHash({ index: entry.index, prevHash: entry.prevHash, decision: entry.decision });
    if (recomputed !== entry.hash) {
      return { ok: false, brokenAt: i, reason: `content hash mismatch at entry ${i} (entry was altered)` };
    }
    expectedPrev = entry.hash;
  }
  return { ok: true, brokenAt: null };
}

/** The current chain head hash — the single value to anchor on-chain. Empty chain ⇒ genesis. */
export function headHash(chain: readonly LedgerEntry[]): string {
  return chain.length === 0 ? GENESIS_PREV_HASH : chain[chain.length - 1]!.hash;
}
