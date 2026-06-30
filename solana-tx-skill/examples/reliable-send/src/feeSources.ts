/**
 * Network-bound priority-fee sources. Each returns a raw micro-lamports/CU
 * number that you then clamp with ../core/feeOracle (ALWAYS clamp).
 *
 * Mirrors skill/priority-fees.md. These do I/O, so they're outside the
 * pure, unit-tested core.
 */
import { percentileFee } from "./core/feeOracle.js";

/** Helius getPriorityFeeEstimate (account-scoped via the serialized tx). */
export async function heliusPriorityFee(
  heliusRpcUrl: string,
  serializedTxBase64: string,
): Promise<number> {
  const res = await fetch(heliusRpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "1",
      method: "getPriorityFeeEstimate",
      params: [
        {
          transaction: serializedTxBase64,
          options: { recommended: true, transactionEncoding: "base64" },
        },
      ],
    }),
  });
  const json = (await res.json()) as { result?: { priorityFeeEstimate?: number } };
  return Math.ceil(json.result?.priorityFeeEstimate ?? 1);
}

/**
 * Native getRecentPrioritizationFees, scoped to writable accounts.
 * `rpc` is any object exposing the standard JSON-RPC method.
 */
export async function nativePriorityFee(
  rpcUrl: string,
  writableAccounts: string[],
  percentile = 0.75,
): Promise<number> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "1",
      method: "getRecentPrioritizationFees",
      params: [writableAccounts],
    }),
  });
  const json = (await res.json()) as {
    result?: Array<{ slot: number; prioritizationFee: number }>;
  };
  const fees = (json.result ?? []).map((f) => f.prioritizationFee);
  return percentileFee(fees, percentile);
}

/** Jito tip floor (lamports), from the public tip_floor endpoint. */
export async function jitoTipFloorLamports(
  multiplier = 1.5,
  floorLamports = 10_000,
): Promise<number> {
  const res = await fetch("https://bundles.jito.wtf/api/v1/bundles/tip_floor");
  const rows = (await res.json()) as Array<{ landed_tips_50th_percentile?: number }>;
  const p50Sol = rows[0]?.landed_tips_50th_percentile ?? 0;
  const p50Lamports = Math.ceil(p50Sol * 1_000_000_000);
  return Math.max(floorLamports, Math.ceil(p50Lamports * multiplier));
}
