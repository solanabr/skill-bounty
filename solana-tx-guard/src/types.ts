/**
 * Core types for solana-tx-guard.
 *
 * The guard pipeline turns a transaction into a {@link GuardResult}: a verdict
 * (SAFE / WARN / BLOCK) plus a list of {@link Finding}s explaining why. The
 * verdict is the highest severity among findings, optionally escalated by the
 * caller's {@link Policy}.
 */

/** Severity of a single finding. Verdict is derived from the max severity. */
export type Severity = "info" | "warn" | "critical";

/** Final decision an agent should act on. */
export type Verdict = "SAFE" | "WARN" | "BLOCK";

/** A single thing the guard noticed about a transaction. */
export interface Finding {
  /** Stable machine code, e.g. "SOL_TRANSFER", "UNKNOWN_PROGRAM". */
  code: string;
  severity: Severity;
  /** Human-readable, agent-facing explanation. */
  message: string;
  /** Index of the instruction this finding came from, if applicable. */
  ix?: number;
  /** Structured extra data (amount, program id, recipient, ...). */
  data?: Record<string, unknown>;
}

/**
 * Policy the agent enforces. Everything is optional; an empty policy still runs
 * the full static + simulation analysis and reports findings, it just does not
 * escalate anything to BLOCK on its own.
 */
export interface Policy {
  /**
   * Maximum total native SOL (in lamports) the transaction may move OUT of the
   * owner account. Exceeding this is a BLOCK. Counts both static
   * `SystemProgram.transfer` amounts and the simulated native balance drop.
   */
  maxLamportsOut?: number;
  /** Base58 addresses the owner is allowed to send funds to. Empty/undefined = no restriction. */
  recipientAllowlist?: string[];
  /** Extra program ids (base58) considered trusted beyond the built-in known-safe set. */
  programAllowlist?: string[];
  /** If false (default), invoking a program not in the known/allowed set is a BLOCK. If true, it is only a WARN. */
  allowUnverifiedPrograms?: boolean;
  /** Treat token `Approve`/`SetAuthority` (delegation / authority handover) as BLOCK. Default true. */
  blockOnDelegation?: boolean;
  /** Treat `CloseAccount` as BLOCK. Default true (closing the owner's token/wSOL accounts can drain them). */
  blockOnAccountClose?: boolean;
  /**
   * The agent's own wallet pubkey (base58). Used to scope drain detection:
   * outflows, delegations, and authority changes that touch this account are
   * what matter; movements between unrelated accounts are informational.
   */
  ownerPubkey?: string;
}

/** Result of simulating the transaction against an RPC. */
export interface SimulationResult {
  /** True if the RPC simulation ran. False when no connection was provided or it threw. */
  ran: boolean;
  /** Simulation error (program error / failed tx), if any. */
  err: unknown | null;
  /** Native lamport delta for the owner account (negative = funds left the account). */
  ownerLamportDelta: number | null;
  /** Per-mint owner token deltas (negative = tokens left), keyed by mint base58. */
  ownerTokenDeltas: Record<string, number>;
  /** Program log lines returned by the simulation, if any. */
  logs: string[];
  /** Compute units consumed, if reported. */
  unitsConsumed: number | null;
}

/** Everything the guard learned about a transaction. */
export interface GuardResult {
  verdict: Verdict;
  findings: Finding[];
  /** Whether RPC simulation was part of this result. */
  simulated: boolean;
  /** Raw simulation data, present when `simulated` is true. */
  simulation?: SimulationResult;
  /** Quick rollup for logging / display. */
  summary: {
    programsInvoked: string[];
    /** Total lamports statically requested to leave the owner via SystemProgram.transfer. */
    staticLamportsOut: number;
    instructionCount: number;
    /** True if the transaction uses address lookup tables whose accounts could not be resolved offline. */
    usesLookupTables: boolean;
  };
}
