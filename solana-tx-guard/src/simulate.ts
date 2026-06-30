/**
 * RPC simulation + balance diffing.
 *
 * `simulateTransaction` runs the transaction against a node WITHOUT submitting
 * it, and (with the right config) returns the post-execution account state. We
 * compare pre vs post for the owner's native lamports and token balances, so
 * the agent sees the *actual* effect — including anything hidden inside an
 * unverified program's CPI that static analysis can't read.
 */

import {
  Connection,
  PublicKey,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import type { Finding, SimulationResult } from "./types.js";

/** Minimal slice of `Connection` we depend on, so tests can pass a mock. */
export interface SimulatorConnection {
  simulateTransaction(
    tx: VersionedTransaction,
    config?: unknown,
  ): Promise<{
    value: {
      err: unknown | null;
      logs: string[] | null;
      unitsConsumed?: number | null;
      accounts?: ({ lamports: number; data: [string, string] | Buffer; owner: string } | null)[] | null;
    };
  }>;
}

/** SPL token account layout: amount is a u64 LE at byte offset 64. */
const TOKEN_AMOUNT_OFFSET = 64;
const TOKEN_MINT_OFFSET = 0;

function decodeTokenAmount(data: Uint8Array): bigint {
  if (data.length < TOKEN_AMOUNT_OFFSET + 8) return 0n;
  let v = 0n;
  for (let i = 0; i < 8; i++) v |= BigInt(data[TOKEN_AMOUNT_OFFSET + i]!) << BigInt(8 * i);
  return v;
}

function decodeMint(data: Uint8Array): string | null {
  if (data.length < TOKEN_MINT_OFFSET + 32) return null;
  return new PublicKey(data.subarray(TOKEN_MINT_OFFSET, TOKEN_MINT_OFFSET + 32)).toBase58();
}

function toBytes(data: string[] | [string, string] | Buffer | Uint8Array): Uint8Array {
  if (Array.isArray(data)) {
    // [base64String, "base64"] as returned by simulateTransaction
    return Uint8Array.from(Buffer.from(data[0] ?? "", "base64"));
  }
  return Uint8Array.from(data as Uint8Array);
}

/**
 * Simulate the transaction and diff the owner's balances.
 *
 * To get post-state we ask the node to return the accounts we care about. The
 * owner's system account gives the native lamport delta; the owner's token
 * accounts give per-mint deltas. Pre-state is fetched alongside.
 */
export async function simulateAndDiff(
  connection: Connection | SimulatorConnection,
  tx: VersionedTransaction,
  owner: PublicKey,
  ownedTokenAccounts: PublicKey[] = [],
): Promise<{ result: SimulationResult; findings: Finding[] }> {
  const findings: Finding[] = [];
  const watch = [owner, ...ownedTokenAccounts];

  // Pre-state (only when we have a real Connection with getMultipleAccountsInfo).
  const pre = new Map<string, { lamports: number; tokenAmount: bigint | null }>();
  const conn = connection as Connection;
  if (typeof conn.getMultipleAccountsInfo === "function") {
    const infos = await conn.getMultipleAccountsInfo(watch);
    infos.forEach((info, i) => {
      const key = watch[i]!.toBase58();
      if (!info) {
        pre.set(key, { lamports: 0, tokenAmount: null });
        return;
      }
      const bytes = Uint8Array.from(info.data);
      const isToken = i > 0; // index 0 is the native owner account
      pre.set(key, {
        lamports: info.lamports,
        tokenAmount: isToken ? decodeTokenAmount(bytes) : null,
      });
    });
  }

  let sim;
  try {
    sim = await connection.simulateTransaction(tx, {
      sigVerify: false,
      replaceRecentBlockhash: true,
      accounts: { encoding: "base64", addresses: watch.map((k) => k.toBase58()) },
    });
  } catch (e) {
    return {
      result: {
        ran: false,
        err: e,
        ownerLamportDelta: null,
        ownerTokenDeltas: {},
        logs: [],
        unitsConsumed: null,
      },
      findings: [
        {
          code: "SIMULATION_FAILED",
          severity: "warn",
          message: `RPC simulation could not run (${(e as Error)?.message ?? e}). Falling back to static analysis only.`,
        },
      ],
    };
  }

  const value = sim.value;
  const post = value.accounts ?? [];
  const ownerPost = post[0];
  const ownerPre = pre.get(owner.toBase58());

  let ownerLamportDelta: number | null = null;
  if (ownerPost && ownerPre) {
    ownerLamportDelta = ownerPost.lamports - ownerPre.lamports;
  }

  const ownerTokenDeltas: Record<string, number> = {};
  for (let i = 1; i < watch.length; i++) {
    const acctPost = post[i];
    const key = watch[i]!.toBase58();
    const preEntry = pre.get(key);
    if (!acctPost || !preEntry || preEntry.tokenAmount === null) continue;
    const bytes = toBytes(acctPost.data);
    const mint = decodeMint(bytes) ?? key;
    const delta = decodeTokenAmount(bytes) - preEntry.tokenAmount;
    if (delta !== 0n) ownerTokenDeltas[mint] = (ownerTokenDeltas[mint] ?? 0) + Number(delta);
  }

  const result: SimulationResult = {
    ran: true,
    err: value.err,
    ownerLamportDelta,
    ownerTokenDeltas,
    logs: value.logs ?? [],
    unitsConsumed: value.unitsConsumed ?? null,
  };

  if (value.err) {
    findings.push({
      code: "SIMULATION_ERROR",
      severity: "warn",
      message: `Transaction fails in simulation (${JSON.stringify(value.err)}). It would revert on-chain; review before signing.`,
      data: { err: value.err },
    });
  }
  if (ownerLamportDelta !== null && ownerLamportDelta < 0) {
    findings.push({
      code: "SIM_NATIVE_OUTFLOW",
      severity: "warn",
      message: `Simulation shows the owner's native balance dropping by ${-ownerLamportDelta} lamports.`,
      data: { lamportDelta: ownerLamportDelta },
    });
  }
  for (const [mint, delta] of Object.entries(ownerTokenDeltas)) {
    if (delta < 0) {
      findings.push({
        code: "SIM_TOKEN_OUTFLOW",
        severity: "warn",
        message: `Simulation shows the owner losing ${-delta} base units of token ${mint}.`,
        data: { mint, delta },
      });
    }
  }

  return { result, findings };
}
