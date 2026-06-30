/**
 * transfer-fee-kit.ts  (@solana/kit / web3.js v2)
 *
 * v2 equivalent of ../transfer-fee.ts using the codama-generated
 * @solana-program/token-2022 client: create a mint with TransferFeeConfig,
 * create ATAs, mint, transfer with the fee withheld, then harvest + withdraw.
 *
 * Run: RPC_URL=... RPC_WS=... npx tsx examples/kit-v2/transfer-fee-kit.ts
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
  type IInstruction,
  type TransactionSigner,
} from "@solana/kit";
import { getCreateAccountInstruction } from "@solana-program/system";
import {
  TOKEN_2022_PROGRAM_ADDRESS,
  extension,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync,
  getHarvestWithheldTokensToMintInstruction,
  getInitializeMintInstruction,
  getInitializeTransferFeeConfigInstruction,
  getMintSize,
  getMintToInstruction,
  getTransferCheckedWithFeeInstruction,
  getWithdrawWithheldTokensFromMintInstruction,
} from "@solana-program/token-2022";

const rpc = createSolanaRpc(process.env.RPC_URL ?? "https://api.devnet.solana.com");
const rpcSubscriptions = createSolanaRpcSubscriptions(
  process.env.RPC_WS ?? "wss://api.devnet.solana.com",
);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

/** Build, sign (all referenced signers), send, and confirm a list of instructions. */
async function submit(instructions: IInstruction[], feePayer: TransactionSigner) {
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "finalized" }).send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(feePayer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(blockhash, tx),
    (tx) => appendTransactionMessageInstructions(instructions, tx),
  );
  const signed = await signTransactionMessageWithSigners(message);
  const signature = getSignatureFromTransaction(signed);
  await sendAndConfirm(signed, { commitment: "confirmed" });
  return signature;
}

async function main() {
  const payer = await generateKeyPairSigner(); // replace with a funded signer
  const owner2 = await generateKeyPairSigner();
  const mint = await generateKeyPairSigner();
  const decimals = 9;
  const base = 10n ** BigInt(decimals);
  const feeBps = 200; // 2%
  const maximumFee = 5n * base;

  // Size the mint for the TransferFeeConfig extension (values here only affect
  // structure, not the byte size).
  const space = BigInt(
    getMintSize([
      extension("TransferFeeConfig", {
        transferFeeConfigAuthority: payer.address,
        withdrawWithheldAuthority: payer.address,
        withheldAmount: 0n,
        olderTransferFee: { epoch: 0n, maximumFee: 0n, transferFeeBasisPoints: 0 },
        newerTransferFee: { epoch: 0n, maximumFee: 0n, transferFeeBasisPoints: 0 },
      }),
    ]),
  );
  const rent = await rpc.getMinimumBalanceForRentExemption(space).send();

  // 1) Create the mint: createAccount -> init transfer fee -> init mint.
  await submit(
    [
      getCreateAccountInstruction({
        payer,
        newAccount: mint,
        lamports: rent,
        space,
        programAddress: TOKEN_2022_PROGRAM_ADDRESS,
      }),
      getInitializeTransferFeeConfigInstruction({
        mint: mint.address,
        transferFeeConfigAuthority: payer.address,
        withdrawWithheldAuthority: payer.address,
        transferFeeBasisPoints: feeBps,
        maximumFee,
      }),
      getInitializeMintInstruction({
        mint: mint.address,
        decimals,
        mintAuthority: payer.address,
        freezeAuthority: null,
      }),
    ],
    payer,
  );
  console.log("mint:", mint.address);

  // 2) Derive + create both ATAs (note tokenProgram = TOKEN_2022).
  const [srcAta] = await findAssociatedTokenPda({
    owner: payer.address,
    tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
    mint: mint.address,
  });
  const [dstAta] = await findAssociatedTokenPda({
    owner: owner2.address,
    tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
    mint: mint.address,
  });
  await submit(
    [
      await getCreateAssociatedTokenIdempotentInstructionAsync({
        payer,
        owner: payer.address,
        mint: mint.address,
        tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
      }),
      await getCreateAssociatedTokenIdempotentInstructionAsync({
        payer,
        owner: owner2.address,
        mint: mint.address,
        tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
      }),
    ],
    payer,
  );

  // 3) Mint 1000 tokens to the source ATA.
  await submit(
    [getMintToInstruction({ mint: mint.address, token: srcAta, mintAuthority: payer, amount: 1000n * base })],
    payer,
  );

  // 4) Transfer 100 with the fee (computed client-side for transferCheckedWithFee).
  const amount = 100n * base;
  const raw = (amount * BigInt(feeBps)) / 10_000n;
  const fee = raw > maximumFee ? maximumFee : raw;
  await submit(
    [
      getTransferCheckedWithFeeInstruction({
        source: srcAta,
        mint: mint.address,
        destination: dstAta,
        authority: payer,
        amount,
        decimals,
        fee,
      }),
    ],
    payer,
  );
  console.log(`transferred 100 (fee withheld = ${Number(fee) / Number(base)})`);

  // 5) Harvest withheld fees to the mint, then withdraw to the source ATA.
  await submit(
    [
      getHarvestWithheldTokensToMintInstruction({ mint: mint.address, sources: [dstAta] }),
      getWithdrawWithheldTokensFromMintInstruction({
        mint: mint.address,
        feeReceiver: srcAta,
        withdrawWithheldAuthority: payer,
      }),
    ],
    payer,
  );
  console.log("harvested + withdrew withheld fees");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
