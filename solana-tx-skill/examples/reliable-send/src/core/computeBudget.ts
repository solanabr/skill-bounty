/**
 * Compute-unit right-sizing. Pure functions — no network, no SDK.
 * Mirrors skill/compute-budget.md.
 */

export const MAX_CU_PER_TX = 1_400_000;
export const DEFAULT_CU_FLOOR = 1_000;
export const DEFAULT_CU_HEADROOM = 1.1;

export interface SizeCuOptions {
  /** Minimum CU to request even for trivial txs. */
  floor?: number;
  /** Multiplier applied to the simulated estimate for safety. */
  headroom?: number;
  /** Hard cap (protocol max is 1.4M). */
  cap?: number;
}

/**
 * Turn a simulated CU estimate into a CU limit to request:
 * floor it, add headroom, cap it at the protocol max.
 */
export function sizeComputeUnits(estimate: number, opts: SizeCuOptions = {}): number {
  const floor = opts.floor ?? DEFAULT_CU_FLOOR;
  const headroom = opts.headroom ?? DEFAULT_CU_HEADROOM;
  const cap = Math.min(opts.cap ?? MAX_CU_PER_TX, MAX_CU_PER_TX);
  if (!Number.isFinite(estimate) || estimate <= 0) return floor;
  // Subtract a tiny epsilon to absorb float representation error
  // (e.g. 100000 * 1.1 === 110000.00000000001) before ceiling.
  const withHeadroom = Math.ceil(estimate * headroom - 1e-9);
  return Math.min(cap, Math.max(floor, withHeadroom));
}

/**
 * Priority fee in lamports for a given CU price (micro-lamports/CU) and CU limit.
 * fee = ceil(price * limit / 1e6). Matches the on-chain formula.
 */
export function priorityFeeLamports(microLamportsPerCu: number, cuLimit: number): number {
  return Math.ceil((microLamportsPerCu * cuLimit) / 1_000_000);
}

/** Total fee = base (5000/sig) + priority. */
export function totalFeeLamports(
  microLamportsPerCu: number,
  cuLimit: number,
  signatures = 1,
): number {
  return 5_000 * signatures + priorityFeeLamports(microLamportsPerCu, cuLimit);
}

/** Flag the classic overpayment pattern: requesting far more CU than used. */
export function isOverBudgeted(requested: number, used: number, ratio = 1.5): boolean {
  if (used <= 0) return false;
  return requested / used > ratio;
}
