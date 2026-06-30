/**
 * transfer-fee.ts
 *
 * Create a Token-2022 mint with the TransferFeeConfig extension, mint to an
 * ATA, transfer with the fee withheld, then harvest withheld fees to the mint
 * and withdraw them to the fee authority.
 *
 * Transfer fees are withheld INTO the recipient's token account; you sweep
 * them later. Amounts and maximumFee are in BASE UNITS (scaled by decimals).
 *
 * Run: RPC_URL=https://api.devnet.solana.com npx tsx examples/transfer-fee.ts
 * Deps: @solana/web3.js @solana/spl-token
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
  createInitializeTransferFeeConfigInstruction,
  getMintLen,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
  mintTo,
  transferCheckedWithFee,
  harvestWithheldTokensToMint,
  withdrawWithheldTokensFromMint,
} from "@solana/spl-token";

const connection = new Connection(
  process.env.RPC_URL ?? clusterApiUrl("devnet"),
  "confirmed",
);

async function main() {
  const payer = Keypair.generate(); // replace with a funded keypair
  const mint = Keypair.generate();
  const decimals = 9;
  const base = 10 ** decimals;

  // 2% fee, capped at 5 whole tokens (note: maximumFee is in BASE UNITS).
  const feeBasisPoints = 200;
  const maximumFee = BigInt(5 * base);

  const mintLen = getMintLen([ExtensionType.TransferFeeConfig]);
  const lamports = await connection.getMinimumBalanceForRentExemption(mintLen);

  // --- create the mint with the transfer-fee extension ---
  const createTx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: mintLen,
      lamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    // Extension init BEFORE the mint init.
    createInitializeTransferFeeConfigInstruction(
      mint.publicKey,
      payer.publicKey, // transferFeeConfigAuthority (can change fee)
      payer.publicKey, // withdrawWithheldAuthority (can withdraw fees)
      feeBasisPoints,
      maximumFee,
      TOKEN_2022_PROGRAM_ID,
    ),
    createInitializeMintInstruction(
      mint.publicKey,
      decimals,
      payer.publicKey,
      null,
      TOKEN_2022_PROGRAM_ID,
    ),
  );
  await sendAndConfirmTransaction(connection, createTx, [payer, mint]);
  console.log("mint:", mint.publicKey.toBase58());

  // --- source + destination ATAs (note TOKEN_2022_PROGRAM_ID!) ---
  const owner2 = Keypair.generate();
  const srcAta = getAssociatedTokenAddressSync(
    mint.publicKey,
    payer.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  const dstAta = getAssociatedTokenAddressSync(
    mint.publicKey,
    owner2.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(
        payer.publicKey,
        srcAta,
        payer.publicKey,
        mint.publicKey,
        TOKEN_2022_PROGRAM_ID,
      ),
      createAssociatedTokenAccountIdempotentInstruction(
        payer.publicKey,
        dstAta,
        owner2.publicKey,
        mint.publicKey,
        TOKEN_2022_PROGRAM_ID,
      ),
    ),
    [payer],
  );

  // --- mint 1000 tokens to the source ATA ---
  await mintTo(
    connection,
    payer,
    mint.publicKey,
    srcAta,
    payer,
    BigInt(1000 * base),
    [],
    undefined,
    TOKEN_2022_PROGRAM_ID,
  );

  // --- transfer 100 tokens; compute the fee ourselves for transferCheckedWithFee ---
  const amount = BigInt(100 * base);
  const fee =
    (amount * BigInt(feeBasisPoints)) / 10_000n > maximumFee
      ? maximumFee
      : (amount * BigInt(feeBasisPoints)) / 10_000n;

  await transferCheckedWithFee(
    connection,
    payer,
    srcAta,
    mint.publicKey,
    dstAta,
    payer,
    amount,
    decimals,
    fee,
    [],
    undefined,
    TOKEN_2022_PROGRAM_ID,
  );
  console.log(`transferred 100 (fee withheld = ${Number(fee) / base})`);

  // --- harvest withheld fees from the dest account into the mint, then withdraw ---
  await harvestWithheldTokensToMint(
    connection,
    payer,
    mint.publicKey,
    [dstAta],
    undefined,
    TOKEN_2022_PROGRAM_ID,
  );
  await withdrawWithheldTokensFromMint(
    connection,
    payer,
    mint.publicKey,
    srcAta, // destination for the collected fees
    payer, // withdrawWithheldAuthority
    [],
    undefined,
    TOKEN_2022_PROGRAM_ID,
  );
  console.log("harvested + withdrew withheld fees");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
