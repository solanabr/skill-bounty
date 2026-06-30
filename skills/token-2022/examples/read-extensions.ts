/**
 * read-extensions.ts
 *
 * Detect whether a token belongs to Token-2022, then enumerate the extensions
 * present on its mint. Always branch on the owning program — never assume.
 *
 * Run: RPC_URL=... npx tsx examples/read-extensions.ts <MINT_ADDRESS>
 * Deps: @solana/web3.js @solana/spl-token
 */
import { Connection, PublicKey, clusterApiUrl } from "@solana/web3.js";
import {
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getMint,
  getExtensionTypes,
  getTransferFeeConfig,
  getMetadataPointerState,
  ExtensionType,
} from "@solana/spl-token";

const connection = new Connection(
  process.env.RPC_URL ?? clusterApiUrl("devnet"),
  "confirmed",
);

async function main() {
  const mintAddress = process.argv[2];
  if (!mintAddress) throw new Error("usage: read-extensions.ts <MINT_ADDRESS>");
  const mintPk = new PublicKey(mintAddress);

  const accInfo = await connection.getAccountInfo(mintPk);
  if (!accInfo) throw new Error("mint account not found");

  const isToken2022 = accInfo.owner.equals(TOKEN_2022_PROGRAM_ID);
  const isLegacy = accInfo.owner.equals(TOKEN_PROGRAM_ID);
  console.log(
    `program: ${isToken2022 ? "Token-2022" : isLegacy ? "Token (legacy)" : accInfo.owner.toBase58()}`,
  );
  if (!isToken2022) return; // legacy tokens have no extensions

  const mint = await getMint(connection, mintPk, "confirmed", TOKEN_2022_PROGRAM_ID);
  const extensions = getExtensionTypes(mint.tlvData);
  console.log("extensions:", extensions.map((e) => ExtensionType[e]).join(", ") || "(none)");

  const fee = getTransferFeeConfig(mint);
  if (fee) {
    console.log(
      `transfer fee: ${fee.newerTransferFee.transferFeeBasisPoints} bps, ` +
        `max ${fee.newerTransferFee.maximumFee}`,
    );
  }
  const pointer = getMetadataPointerState(mint);
  if (pointer?.metadataAddress) {
    console.log("metadata address:", pointer.metadataAddress.toBase58());
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
