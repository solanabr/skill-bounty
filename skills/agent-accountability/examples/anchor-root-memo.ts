/**
 * Example: anchor a decision-ledger chain head on Solana devnet via the SPL Memo program.
 *
 * Produces a real, explorer-linkable transaction signature when the fee payer is funded. Run:
 *   npm run anchor
 *
 * Uses an ephemeral devnet keypair funded by airdrop unless SOLANA_KEYPAIR is set. Public devnet
 * faucets are often rate-limited; for a reliable run, set SOLANA_KEYPAIR to a funded devnet wallet.
 */

import { appendDecision, headHash, type LedgerEntry } from "../src/ledger.js";
import { anchorHead } from "../src/anchor.js";

// Build a tiny ledger so we have a real chain head to anchor.
const chain: LedgerEntry[] = [];
chain.push(
  appendDecision(chain, {
    agentId: "demo-agent",
    marketRef: "jupiter-predict:example-event",
    question: "Will the example event resolve YES?",
    side: "yes",
    conviction: 0.62,
    inputs: { momentum: 0.3, fundingRate: -0.01 },
    rationale: "Illustrative decision used only to produce a non-empty chain head to anchor.",
    decidedAt: new Date().toISOString(),
  }),
);

const head = headHash(chain);
console.log(`Chain head to anchor: ${head}`);

const receipt = await anchorHead(head);
console.log("Anchored on-chain.");
console.log(`  signature : ${receipt.signature}`);
console.log(`  memo      : ${receipt.memo}`);
console.log(`  program   : ${receipt.programId}`);
console.log(`  fee payer : ${receipt.feePayer}`);
console.log(`  explorer  : https://explorer.solana.com/tx/${receipt.signature}?cluster=devnet`);
