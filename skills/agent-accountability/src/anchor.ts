/**
 * On-chain anchor — commit the ledger's chain head to Solana so the whole decision history becomes
 * tamper-evident against an immutable, timestamped transaction.
 *
 * Demo path: the SPL Memo program (cheap, universally verifiable, no custom program to deploy). The
 * program address is loaded from the SDK constant MEMO_PROGRAM_ADDRESS — never hardcoded.
 * Production paths (a minimal PDA, or compressed state) are documented in docs/roadmap.md.
 *
 * Config comes from the environment with documented defaults; no keys or URLs are baked in.
 *   SOLANA_RPC_URL      (default https://api.devnet.solana.com)
 *   SOLANA_RPC_WS_URL   (default wss://api.devnet.solana.com)
 *   SOLANA_KEYPAIR      path to a 64-byte secret key JSON; if unset, an ephemeral devnet key is used
 *                       and funded via airdrop.
 *   SOLANA_AIRDROP_LAMPORTS
 *                       devnet-only airdrop size for the ephemeral signer.
 */

import { readFile } from "node:fs/promises";
import {
  airdropFactory,
  appendTransactionMessageInstruction,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  devnet,
  generateKeyPairSigner,
  getSignatureFromTransaction,
  lamports,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type KeyPairSigner,
} from "@solana/kit";
import { MEMO_PROGRAM_ADDRESS, getAddMemoInstruction } from "@solana-program/memo";

export interface AnchorConfig {
  rpcUrl: string;
  rpcWsUrl: string;
  keypairPath: string | undefined;
  airdropLamports: bigint;
}

/** Devnet airdrop for the ephemeral demo signer (devnet-only convenience). Override via SOLANA_KEYPAIR. */
const DEFAULT_DEVNET_AIRDROP_LAMPORTS = 10_000_000n;

function parseLamportsFromEnv(value: string | undefined): bigint {
  if (value == null || value === "") return DEFAULT_DEVNET_AIRDROP_LAMPORTS;
  const parsed = BigInt(value);
  if (parsed <= 0n) throw new Error("SOLANA_AIRDROP_LAMPORTS must be a positive integer");
  return parsed;
}

export function anchorConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AnchorConfig {
  return {
    rpcUrl: env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com",
    rpcWsUrl: env.SOLANA_RPC_WS_URL ?? "wss://api.devnet.solana.com",
    keypairPath: env.SOLANA_KEYPAIR,
    airdropLamports: parseLamportsFromEnv(env.SOLANA_AIRDROP_LAMPORTS),
  };
}

export interface AnchorReceipt {
  signature: string;
  memo: string;
  feePayer: string;
  programId: string;
  rpcUrl: string;
}

/**
 * Anchor an arbitrary string (the chain head hash, optionally tagged) on-chain via a Memo instruction.
 * Returns the confirmed transaction signature — the real, explorer-linkable artifact.
 */
export async function anchorHead(headHashHex: string, cfg = anchorConfigFromEnv(), tag = "agent-accountability:v1"): Promise<AnchorReceipt> {
  const memo = `${tag}:${headHashHex}`;
  // devnet() brands the URLs so the RPC type carries requestAirdrop (devnet-first demo).
  const rpc = createSolanaRpc(devnet(cfg.rpcUrl));
  const rpcSubscriptions = createSolanaRpcSubscriptions(devnet(cfg.rpcWsUrl));

  let signer: KeyPairSigner;
  if (cfg.keypairPath) {
    const bytes = new Uint8Array(JSON.parse(await readFile(cfg.keypairPath, "utf8")) as number[]);
    signer = await createKeyPairSignerFromBytes(bytes);
  } else {
    // Ephemeral signer for the demo, funded on devnet. Never do this on mainnet.
    signer = await generateKeyPairSigner();
    const airdrop = airdropFactory({ rpc, rpcSubscriptions });
    await airdrop({ recipientAddress: signer.address, lamports: lamports(cfg.airdropLamports), commitment: "confirmed" });
  }

  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();

  const base = setTransactionMessageFeePayerSigner(signer, createTransactionMessage({ version: 0 }));
  const withLifetime = setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, base);
  const message = appendTransactionMessageInstruction(getAddMemoInstruction({ memo }), withLifetime);

  const signedTransaction = await signTransactionMessageWithSigners(message);
  const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });
  // signTransactionMessageWithSigners widens the lifetime to the general union; the message was built
  // with a blockhash lifetime, so narrow to exactly what the blockhash send factory expects.
  await sendAndConfirm(signedTransaction as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  const signature = getSignatureFromTransaction(signedTransaction);

  return {
    signature,
    memo,
    feePayer: signer.address,
    programId: MEMO_PROGRAM_ADDRESS,
    rpcUrl: cfg.rpcUrl,
  };
}
