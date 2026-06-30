#!/usr/bin/env -S npx tsx
/**
 * txguard CLI — inspect a serialized transaction from the shell or an agent.
 *
 *   txguard check --tx <base64> [--rpc <url>] [--owner <pubkey>]
 *                 [--max-sol <amount>] [--allow <addr,addr,...>]
 *                 [--allow-unverified] [--json]
 *
 * Reads the transaction from --tx, or from stdin if --tx is omitted. Prints a
 * SAFE / WARN / BLOCK verdict and the findings. Exit code: 0 SAFE, 1 WARN,
 * 2 BLOCK, 3 usage/error — so a signing script can gate on `$?`.
 */

import { Connection, VersionedTransaction } from "@solana/web3.js";
import { guard } from "./index.js";
import type { Policy } from "./types.js";

interface Args {
  [key: string]: string | boolean;
}

function parseArgs(argv: string[]): { cmd: string; args: Args } {
  const cmd = argv[0] ?? "";
  const args: Args = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return { cmd, args };
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8").trim();
}

function deserialize(raw: string): VersionedTransaction {
  const trimmed = raw.trim();
  // Try base64 first (the canonical wire format), then base58.
  try {
    return VersionedTransaction.deserialize(Uint8Array.from(Buffer.from(trimmed, "base64")));
  } catch {
    // base58 fallback would require bs58; base64 is the standard, so we surface a clear error.
    throw new Error("Could not deserialize transaction. Provide base64-encoded wire bytes.");
  }
}

const VERDICT_EXIT = { SAFE: 0, WARN: 1, BLOCK: 2 } as const;

async function main() {
  const { cmd, args } = parseArgs(process.argv.slice(2));

  if (cmd !== "check" || args.help) {
    process.stderr.write(
      "Usage: txguard check --tx <base64> [--rpc <url>] [--owner <pubkey>]\n" +
        "                     [--max-sol <amount>] [--allow <addr,addr>]\n" +
        "                     [--allow-unverified] [--json]\n" +
        "  --tx omitted => read base64 transaction from stdin\n",
    );
    process.exit(3);
  }

  let raw: string;
  if (typeof args.tx === "string") raw = args.tx;
  else raw = await readStdin();
  if (!raw) {
    process.stderr.write("No transaction provided (use --tx or pipe via stdin).\n");
    process.exit(3);
  }

  let tx: VersionedTransaction;
  try {
    tx = deserialize(raw);
  } catch (e) {
    process.stderr.write(`Error: ${(e as Error).message}\n`);
    process.exit(3);
  }

  const policy: Policy = {};
  if (typeof args.owner === "string") policy.ownerPubkey = args.owner;
  if (typeof args["max-sol"] === "string") policy.maxLamportsOut = Math.round(Number(args["max-sol"]) * 1e9);
  if (typeof args.allow === "string") policy.recipientAllowlist = args.allow.split(",").map((s) => s.trim());
  if (args["allow-unverified"]) policy.allowUnverifiedPrograms = true;

  const connection = typeof args.rpc === "string" ? new Connection(args.rpc, "confirmed") : undefined;

  const result = await guard(tx, { policy, connection });

  if (args.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } else {
    const icon = result.verdict === "SAFE" ? "✅" : result.verdict === "WARN" ? "⚠️ " : "⛔";
    process.stdout.write(`\n${icon} ${result.verdict}\n`);
    process.stdout.write(
      `   ${result.summary.instructionCount} instruction(s), programs: ${result.summary.programsInvoked.join(", ") || "none"}\n`,
    );
    if (result.simulated) process.stdout.write(`   simulated: yes\n`);
    if (result.findings.length === 0) {
      process.stdout.write("   no findings.\n");
    } else {
      for (const f of result.findings) {
        const tag = f.severity === "critical" ? "[BLOCK]" : f.severity === "warn" ? "[WARN] " : "[info] ";
        process.stdout.write(`   ${tag} ${f.code}: ${f.message}\n`);
      }
    }
    process.stdout.write("\n");
  }

  process.exit(VERDICT_EXIT[result.verdict]);
}

main().catch((e) => {
  process.stderr.write(`Fatal: ${(e as Error)?.stack ?? e}\n`);
  process.exit(3);
});
