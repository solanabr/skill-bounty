/**
 * Priority-fee selection. Pure functions — no network.
 * Mirrors skill/priority-fees.md. The network-bound oracle calls
 * (Helius / getRecentPrioritizationFees) live in ../feeSources.ts and
 * feed their numbers through these.
 */

export interface FeeBounds {
  /** Never bid below this (micro-lamports/CU). */
  floor?: number;
  /** NEVER bid above this. Required guard against oracle spikes / unsafeMax. */
  ceiling: number;
}

/** Clamp a raw oracle estimate into a safe range. The ceiling is mandatory. */
export function clampPriorityFee(raw: number, bounds: FeeBounds): number {
  const floor = bounds.floor ?? 1;
  if (!Number.isFinite(raw) || raw < 0) return floor;
  return Math.min(bounds.ceiling, Math.max(floor, Math.ceil(raw)));
}

/**
 * Percentile of recent prioritization fees, scoped to writable accounts upstream.
 * Used with native getRecentPrioritizationFees. Drops zeros (no contention).
 */
export function percentileFee(fees: number[], percentile = 0.75): number {
  const values = fees.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (values.length === 0) return 1; // no recent contention → minimal bid
  const idx = Math.min(values.length - 1, Math.floor(values.length * percentile));
  return Math.ceil(values[idx] ?? 1);
}

/**
 * Raise the fee on a rebuild-after-expiry retry, staying under the ceiling.
 * attempt 0 = base bid, each subsequent attempt multiplies by `factor`.
 */
export function stepUpFee(
  base: number,
  attempt: number,
  bounds: FeeBounds,
  factor = 1.5,
): number {
  const raised = Math.ceil(base * Math.pow(factor, Math.max(0, attempt)));
  return clampPriorityFee(raised, bounds);
}

export type Urgency = "min" | "low" | "medium" | "high" | "veryHigh";

export interface PriorityFeeLevels {
  min?: number;
  low?: number;
  medium?: number;
  high?: number;
  veryHigh?: number;
  unsafeMax?: number;
}

/** Pick a level from a Helius priorityFeeLevels map by urgency, then clamp. */
export function selectLevel(
  levels: PriorityFeeLevels,
  urgency: Urgency,
  bounds: FeeBounds,
): number {
  const raw = levels[urgency] ?? levels.medium ?? levels.high ?? 1;
  return clampPriorityFee(raw, bounds);
}
