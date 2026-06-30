/**
 * create-mint-with-metadata-kit.ts  (@solana/kit / web3.js v2)
 *
 * v2 equivalent of ../create-mint-with-metadata.ts: create a mint with the
 * Metadata Pointer extension pointing at itself, then write on-chain Token
 * Metadata + a custom field, using @solana-program/token-2022.
 *
 * Ordering rule (same as v1): create the account sized for the metadata-pointer
 * extension only, but PRE-FUND rent for mintSize + metadataLen. InitializeTokenMetadata
 * reallocs into the prepaid lamports.
 *
 * Run: RPC_URL=... RPC_WS=... npx tsx examples/kit-v2/create-mint-with-metadata-kit.ts
 * Deps: @solana/kit @solana-program/system @solana-program/token-2022
 */
import {
  appendTransactionMessageInstructions,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  generateKeyPairSigner,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import { getCreateAccountInstruction } from "@solana-program/system";
import {
  TOKEN_2022_PROGRAM_ADDRESS,
  extension,
  getInitializeMetadataPointerInstruction,
  getInitializeMintInstruction,
  getInitializeTokenMetadataInstruction,
  getMintSize,
  getUpdateTokenMetadataFieldInstruction,
  tokenMetadataField,
} from "@solana-program/token-2022";

const rpc = createSolanaRpc(process.env.RPC_URL ?? "https://api.devnet.solana.com");
const rpcSubscriptions = createSolanaRpcSubscriptions(
  process.env.RPC_WS ?? "wss://api.devnet.solana.com",
);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

const enc = new TextEncoder();
const len = (s: string) => enc.encode(s).length;

/** Byte length of the TokenMetadata TLV record (type+length header + struct). */
function metadataLength(name: string, symbol: string, uri: string, fields: [string, string][]) {
  let n = 2 + 2; // TLV type + length
  n += 32 + 32; // update_authority + mint
  n += 4 + len(name) + 4 + len(symbol) + 4 + len(uri);
  n += 4; // additionalMetadata vec length
  for (const [k, v] of fields) n += 4 + len(k) + 4 + len(v);
  return n;
}

async function main() {
  const payer = await generateKeyPairSigner(); // replace with a funded signer
  const mint = await generateKeyPairSigner();
  const decimals = 6;

  const name = "Example Extension Token";
  const symbol = "EXT";
  const uri = "https://example.com/token.json";
  const customField: [string, string] = ["category", "demo"];

  // Account holds only the metadata-pointer extension; metadata is appended via realloc.
  const mintSize = getMintSize([
    extension("MetadataPointer", { authority: payer.address, metadataAddress: mint.address }),
  ]);
  const metadataLen = metadataLength(name, symbol, uri, [customField]);
  const space = BigInt(mintSize);
  const rent = await rpc.getMinimumBalanceForRentExemption(BigInt(mintSize + metadataLen)).send();

  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "finalized" }).send();

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(payer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(blockhash, tx),
    (tx) =>
      appendTransactionMessageInstructions(
        [
          // 1) Create the mint account (space = mintSize only; rent funds mintSize+metadataLen).
          getCreateAccountInstruction({
            payer,
            newAccount: mint,
            lamports: rent,
            space,
            programAddress: TOKEN_2022_PROGRAM_ADDRESS,
          }),
          // 2) Metadata pointer BEFORE the mint init; point at self.
          getInitializeMetadataPointerInstruction({
            mint: mint.address,
            authority: payer.address,
            metadataAddress: mint.address,
          }),
          // 3) Initialize the mint.
          getInitializeMintInstruction({
            mint: mint.address,
            decimals,
            mintAuthority: payer.address,
            freezeAuthority: null,
          }),
          // 4) Write metadata INTO the mint (reallocs the account).
          getInitializeTokenMetadataInstruction({
            metadata: mint.address,
            updateAuthority: payer.address,
            mint: mint.address,
            mintAuthority: payer,
            name,
            symbol,
            uri,
          }),
          // 5) Add the custom additionalMetadata field.
          getUpdateTokenMetadataFieldInstruction({
            metadata: mint.address,
            updateAuthority: payer,
            field: tokenMetadataField("Key", [customField[0]]),
            value: customField[1],
          }),
        ],
        tx,
      ),
  );

  const signed = await signTransactionMessageWithSigners(message);
  const signature = getSignatureFromTransaction(signed);
  await sendAndConfirm(signed, { commitment: "confirmed" });
  console.log("mint:", mint.address);
  console.log("signature:", signature);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
