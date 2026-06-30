/**
 * create-mint-with-metadata.ts
 *
 * Create a Token-2022 mint with the Metadata Pointer extension pointing at the
 * mint itself, then write on-chain Token Metadata (name/symbol/uri + a custom
 * field) — no Metaplex program required.
 *
 * Key ordering rule: TokenMetadata is variable length, so create the account
 * with space = mintLen (metadata-pointer only), but PRE-FUND rent for
 * mintLen + metadataLen. The metadata init reallocs into the prepaid lamports.
 *
 * Run: RPC_URL=https://api.devnet.solana.com npx tsx examples/create-mint-with-metadata.ts
 * Deps: @solana/web3.js @solana/spl-token @solana/spl-token-metadata
 */
import {
  Connection,
  Keypair,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
  clusterApiUrl,
} from "@solana/web3.js";
import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID,
  createInitializeMintInstruction,
  createInitializeMetadataPointerInstruction,
  getMintLen,
  getMinimumBalanceForRentExemptMint,
  TYPE_SIZE,
  LENGTH_SIZE,
} from "@solana/spl-token";
import {
  createInitializeInstruction,
  createUpdateFieldInstruction,
  pack,
  type TokenMetadata,
} from "@solana/spl-token-metadata";

const connection = new Connection(
  process.env.RPC_URL ?? clusterApiUrl("devnet"),
  "confirmed",
);

async function main() {
  const payer = Keypair.generate(); // replace with a funded keypair
  const mint = Keypair.generate();
  const decimals = 6;

  const metadata: TokenMetadata = {
    mint: mint.publicKey,
    name: "Example Extension Token",
    symbol: "EXT",
    uri: "https://example.com/token.json",
    additionalMetadata: [["category", "demo"]],
  };

  // Sizes: account holds the metadata-pointer extension; metadata is appended.
  const mintLen = getMintLen([ExtensionType.MetadataPointer]);
  const metadataLen = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  const lamports = await connection.getMinimumBalanceForRentExemption(
    mintLen + metadataLen,
  );

  const tx = new Transaction().add(
    // 1) Create the mint account with space = mintLen ONLY (not + metadataLen).
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: mintLen,
      lamports, // funds rent for mintLen + metadataLen
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    // 2) Metadata pointer must be initialized BEFORE the mint. Point at self.
    createInitializeMetadataPointerInstruction(
      mint.publicKey,
      payer.publicKey, // update authority for the pointer
      mint.publicKey, // metadata lives in the mint account itself
      TOKEN_2022_PROGRAM_ID,
    ),
    // 3) Initialize the mint.
    createInitializeMintInstruction(
      mint.publicKey,
      decimals,
      payer.publicKey, // mint authority
      null, // freeze authority
      TOKEN_2022_PROGRAM_ID,
    ),
    // 4) Write the token metadata INTO the mint (reallocs the account).
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mint.publicKey,
      updateAuthority: payer.publicKey,
      mint: mint.publicKey,
      mintAuthority: payer.publicKey,
      name: metadata.name,
      symbol: metadata.symbol,
      uri: metadata.uri,
    }),
    // 5) Add each custom field (additionalMetadata) one update at a time.
    createUpdateFieldInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mint.publicKey,
      updateAuthority: payer.publicKey,
      field: metadata.additionalMetadata[0][0],
      value: metadata.additionalMetadata[0][1],
    }),
  );

  const sig = await sendAndConfirmTransaction(connection, tx, [payer, mint]);
  console.log("mint:", mint.publicKey.toBase58());
  console.log("signature:", sig);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
