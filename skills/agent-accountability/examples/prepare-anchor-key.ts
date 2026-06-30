/**
 * Create or reuse a local devnet fee-payer keypair for the Memo anchor demo.
 *
 * The file is gitignored under .keys/. Fund the printed address with devnet SOL, then run:
 *   SOLANA_KEYPAIR=.keys/agent-accountability-devnet-keypair.json npm run anchor
 */

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createKeyPairSignerFromBytes, generateKeyPairSigner, writeKeyPairSigner, type KeyPairSigner } from "@solana/kit";

const keypairPath = process.argv[2] ?? ".keys/agent-accountability-devnet-keypair.json";

let signer: KeyPairSigner;
if (existsSync(keypairPath)) {
  const bytes = JSON.parse(await readFile(keypairPath, "utf8")) as number[];
  signer = await createKeyPairSignerFromBytes(Uint8Array.from(bytes));
  console.log(`Reusing existing devnet keypair: ${keypairPath}`);
} else {
  signer = await generateKeyPairSigner(true);
  await writeKeyPairSigner(signer, keypairPath);
  console.log(`Created devnet keypair: ${keypairPath}`);
}

console.log(`Fee payer address: ${signer.address}`);
console.log("");
console.log("Fund this address with devnet SOL, then run:");
console.log(`  SOLANA_KEYPAIR=${keypairPath} npm run anchor`);
