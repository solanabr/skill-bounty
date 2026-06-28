# SDK Reference — `@realms-today/spl-governance`

The active production SDK is **`@realms-today/spl-governance`** (Mythic-Project fork;
working assumption `0.3.33`, **[VERIFY]** latest on npm). The historical
`@solana/spl-governance@0.3.28` is **abandoned**. Install:

```bash
npm i @realms-today/spl-governance@^0.3.33 @solana/web3.js@^1.95 bn.js
# Pin transitive deps to avoid silent borsh deserialization breakage:
#   borsh@^0.3.1  superstruct@^0.15.2   (do NOT use @solana/web3.js v2.x)
```

All builders take a mutable `instructions: TransactionInstruction[]` array as their
first argument and **push** into it (they do not send). You assemble the array, then
gate on simulation, then sign and send.

## Program-version helper (call first)

```ts
import { getGovernanceProgramVersion } from '@realms-today/spl-governance'
const programVersion = await getGovernanceProgramVersion(connection, programId)
// programVersion ∈ {1,2,3}. Branch all subsequent calls on it.
// Constants exported by the SDK: PROGRAM_VERSION_V1/V2/V3, PROGRAM_VERSION (=3)
```

## Core builder signatures — [VERIFIED] argument order

```ts
// Create a proposal. V3: pass undefined for proposalIndex and supply proposalSeed.
withCreateProposal(
  instructions, programId, programVersion, realm, governance, tokenOwnerRecord,
  name, descriptionLink, governingTokenMint, governanceAuthority,
  proposalIndex,          // V1/V2 numeric index; pass undefined on V3
  voteType, options, useDenyOption, payer,
  voterWeightRecord?,     // required if the realm uses a voter-weight plugin
  proposalSeed?,          // V3: a fresh PublicKey (e.g. Keypair.generate().publicKey)
): Promise<PublicKey>      // returns the proposal address

// Register a signatory (required before sign-off).
withAddSignatory(
  instructions, programId, programVersion, proposal, tokenOwnerRecord,
  governanceAuthority, signatory, payer,
): Promise<PublicKey>

// Wrap a real instruction into the proposal at an option/index.
withInsertTransaction(
  instructions, programId, programVersion, governance, proposal, tokenOwnerRecord,
  governanceAuthority, index, optionIndex,
  holdUpTime,             // SECONDS (u32), not slots
  transactionInstructions, // InstructionData[]
  payer,
): Promise<PublicKey>

// Move Draft/SigningOff → Voting.
withSignOffProposal(
  instructions, programId, programVersion, realm, governance, proposal,
  signatory, signatoryRecord, proposalOwnerRecord,
): void

// Cast a vote (Approve/Deny/Abstain/Veto).
withCastVote(
  instructions, programId, programVersion, realm, governance, proposal,
  proposalOwnerRecord, tokenOwnerRecord, governanceAuthority, voteGoverningTokenMint,
  vote, payer, voterWeightRecord?, maxVoterWeightRecord?,
): Promise<PublicKey>

// Deposit governing tokens to gain voting power (creates TokenOwnerRecord if needed).
withDepositGoverningTokens(
  instructions, programId, programVersion, realm, governingTokenSource,
  governingTokenMint, governingTokenOwner, governingTokenSourceAuthority, payer,
  amount /* BN */, governingTokenOwnerIsSigner?,
): Promise<PublicKey>
```

## Instruction-data wrapping helpers — [VERIFIED]

```ts
import {
  createInstructionData, serializeInstructionToBase64, getInstructionDataFromBase64,
  InstructionData, AccountMetaData,
} from '@realms-today/spl-governance'

// Real TransactionInstruction -> InstructionData (for withInsertTransaction):
const ixData = createInstructionData(myTransactionInstruction)

// Persist/transport a wrapped instruction as base64 (V1 borsh schema, version-stable):
const b64 = serializeInstructionToBase64(myTransactionInstruction)
const decoded: InstructionData = getInstructionDataFromBase64(b64)
// InstructionData { programId, accounts: AccountMetaData[], data: Uint8Array }
// AccountMetaData { pubkey, isSigner, isWritable }
```

## Read/decode helpers (for analysis)

```ts
import { getProposal, getGovernanceAccounts, getRealm } from '@realms-today/spl-governance'
const proposal = await getProposal(connection, proposalPubkey)
// Fetch the ProposalTransaction accounts for a proposal, then read .instructions[]
// (each element is InstructionData). See proposal-analysis.md for the decode path.
```

> **[VERIFY] at runtime, do not assert:** `withExecuteTransaction` return type
> (void vs signature), `withRefundProposalDeposit` exact name, `TransactionExecutionStatus`
> variant names, and whether the TS field is `holdUpTime` or `legacy`. Confirm against the
> installed package's types before depending on them.

## The Simulate-Before-Submit Gate (mandatory)

The governance SDK has **no built-in simulation**. The skill enforces it. Build the full
instruction array, then simulate the assembled transaction; **only sign+send if `err` is
null.** This is what catches a malformed `InstructionData` *before* it is frozen into a
proposal that would pass a vote and then brick on execution.

```ts
import { Transaction, TransactionMessage, VersionedTransaction } from '@solana/web3.js'

/**
 * Gate: returns the simulation result and a hard boolean. NEVER submit if !ok.
 */
async function simulateGate(connection, instructions, payer, lookupTables = []) {
  const { blockhash } = await connection.getLatestBlockhash('confirmed')
  const msg = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: blockhash,
    instructions,
  }).compileToV0Message(lookupTables)
  const tx = new VersionedTransaction(msg)

  const sim = await connection.simulateTransaction(tx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
    commitment: 'confirmed',
  })

  const ok = sim.value.err === null
  return { ok, err: sim.value.err, logs: sim.value.logs, unitsConsumed: sim.value.unitsConsumed }
}

// Usage in any authoring/treasury flow:
const gate = await simulateGate(connection, instructions, payer)
if (!gate.ok) {
  // STOP. Surface gate.err + the last few gate.logs to the user. Do not sign.
  throw new Error(`Refusing to submit — simulation failed: ${JSON.stringify(gate.err)}`)
}
// only now: sign + sendTransactions (chunk large proposals, e.g. chunkBy=2)
```

Notes:
- Simulate the **same** instruction array you will sign — including
  `withInsertTransaction` — so the wrapped payload is exercised, not just the outer call.
- `replaceRecentBlockhash: true` + `sigVerify: false` lets you simulate before signing.
- Inspect `unitsConsumed` to set a sane compute-budget limit on the real send.
- For the *executed* effect of a proposal (what the governance PDA will CPI into), pair
  this with the red-flag decode in `proposal-analysis.md` — simulation of the authoring
  tx proves the proposal is *well-formed*, not that its eventual effect is *desirable*.
