#!/usr/bin/env -S npx tsx
/**
 * tx-doctor — diagnose why a Solana transaction didn't land.
 *
 * Usage:
 *   npx tsx bin/tx-doctor.ts <signature> [--rpc <url>]
 *   npx tsx bin/tx-doctor.ts --err '<json or string>' [--logs '<l1>;<l2>']
 *
 * With a signature + RPC it fetches the on-chain status/metadata and classifies
 * the failure with the same pure decision tree the skill documents
 * (src/core/diagnose.ts → checklist.md Part 2). Network calls only happen in
 * signature mode; the --err mode is fully offline.
 */
import { diagnose, type DiagnosisInput } from "../src/core/diagnose.js";

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function rpcCall<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: "1", method, params }),
  });
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(json.error.message);
  return json.result as T;
}

async function fromSignature(signature: string, rpcUrl: string): Promise<DiagnosisInput> {
  const statuses = await rpcCall<{
    value: Array<{ confirmationStatus?: DiagnosisInput["confirmationStatus"]; err?: unknown } | null>;
  }>(rpcUrl, "getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
  const status = statuses.value[0];

  let logs: string[] | undefined;
  let requestedCu: number | undefined;
  let unitsConsumed: number | undefined;
  const tx = await rpcCall<{
    meta?: { logMessages?: string[]; computeUnitsConsumed?: number; err?: unknown };
  } | null>(rpcUrl, "getTransaction", [
    signature,
    { maxSupportedTransactionVersion: 0, commitment: "confirmed" },
  ]).catch(() => null);
  if (tx?.meta) {
    logs = tx.meta.logMessages;
    unitsConsumed = tx.meta.computeUnitsConsumed;
    // Best-effort: pull a requested CU limit from logs if present.
    const m = (logs ?? []).join("\n").match(/compute units?: (\d+)/i);
    if (m?.[1]) requestedCu = Number(m[1]);
  }

  return {
    signature,
    confirmationStatus: status?.confirmationStatus ?? null,
    onChainErr: status?.err ?? tx?.meta?.err ?? undefined,
    logs,
    requestedCu,
    unitsConsumed,
  };
}

function fromFlags(): DiagnosisInput {
  const errRaw = arg("--err");
  let onChainErr: unknown;
  if (errRaw) {
    try {
      onChainErr = JSON.parse(errRaw);
    } catch {
      onChainErr = errRaw;
    }
  }
  return {
    sendError: arg("--send-error"),
    onChainErr,
    logs: arg("--logs")?.split(";"),
    confirmationStatus: (arg("--status") as DiagnosisInput["confirmationStatus"]) ?? undefined,
  };
}

async function main(): Promise<void> {
  const signature = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : undefined;
  const rpcUrl = arg("--rpc") ?? process.env.SOLANA_RPC_URL;

  let input: DiagnosisInput;
  if (signature && rpcUrl) {
    input = await fromSignature(signature, rpcUrl);
  } else if (signature && !rpcUrl) {
    console.error("Provide --rpc <url> (or SOLANA_RPC_URL) to inspect a signature, or use --err for offline mode.");
    process.exit(2);
    return;
  } else {
    input = fromFlags();
  }

  const d = diagnose(input);
  const line = "─".repeat(56);
  console.log(line);
  console.log(`  tx-doctor  ·  ${d.category.toUpperCase()}`);
  console.log(line);
  console.log(`  Symptom    : ${d.symptom}`);
  console.log(`  Root cause : ${d.rootCause}`);
  console.log(`  Fix        : ${d.fix}`);
  console.log(`  Read       : skill/${d.skillRef}`);
  console.log(line);
  if (d.category === "deterministic") {
    console.log("  ⚠  Deterministic — do NOT retry. Fix the inputs.");
  } else if (d.category === "transient") {
    console.log("  ↻  Transient — rebuild with a fresh blockhash and retry.");
  }
}

main().catch((e) => {
  console.error("tx-doctor error:", e instanceof Error ? e.message : e);
  process.exit(1);
});
