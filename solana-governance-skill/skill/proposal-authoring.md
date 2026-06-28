# Proposal Authoring

How to construct an executable proposal that **simulates clean before it is submitted**.
Exact signatures live in `references/sdk-reference.md`; this file is the flow and the
decisions. Decoding/auditing an *existing* proposal is `proposal-analysis.md`.

## Mental model

A proposal is a container of options; an executable option holds one or more
`ProposalTransaction`s; each holds a `Vec<InstructionData>` that the **Governance PDA**
will CPI-execute *after* the vote passes and the hold-up elapses. Authoring = wrapping
the real instruction(s) you want the DAO to run, attaching them to a proposal, and
signing it off into voting.

## The canonical build flow ([VERIFIED] against governance-ui)

```
0. resolve programVersion = getGovernanceProgramVersion(connection, programId)
1. (plugin realms only) withUpdateVoterWeightRecord(...)   // VSR etc.
2. withCreateProposal(...)        -> proposalAddress
3. withAddSignatory(...)          // register the creator as signatory
4. for each action:
     ixData = createInstructionData(realInstruction)
     withInsertTransaction(..., holdUpTime, optionIndex, [ixData])
5. >>> SIMULATE GATE <<<          // simulate the whole instruction array; abort on err
6. (binding now?) withSignOffProposal(...)   // else leave as Draft
7. sign + send in chunks (e.g. chunkBy = 2)
```

Step 5 is non-negotiable. See `references/sdk-reference.md` → "Simulate gate". If the
simulation returns a non-null `err`, **stop and report the error + logs; never sign.**

## Worked example — full authoring with the gate

```ts
import {
  getGovernanceProgramVersion, withCreateProposal, withAddSignatory,
  withInsertTransaction, withSignOffProposal, createInstructionData, VoteType,
} from '@realms-today/spl-governance'
import { Keypair, PublicKey, TransactionInstruction } from '@solana/web3.js'
import BN from 'bn.js'

async function authorProposal(opts: {
  connection, programId: PublicKey, realm: PublicKey, governance: PublicKey,
  tokenOwnerRecord: PublicKey, governingTokenMint: PublicKey, authority: PublicKey,
  payer: PublicKey, name: string, descriptionLink: string,
  actions: TransactionInstruction[],   // the real instructions the DAO should run
  holdUpSeconds: number, makeBinding: boolean,
}) {
  const ixs: TransactionInstruction[] = []
  const version = await getGovernanceProgramVersion(opts.connection, opts.programId)

  // V3 uses a proposalSeed; V1/V2 use a numeric index.
  const proposalSeed = version >= 3 ? Keypair.generate().publicKey : undefined
  const proposalIndex = version >= 3 ? undefined : await nextProposalIndex(opts) // your counter

  const proposal = await withCreateProposal(
    ixs, opts.programId, version, opts.realm, opts.governance, opts.tokenOwnerRecord,
    opts.name, opts.descriptionLink, opts.governingTokenMint, opts.authority,
    proposalIndex, VoteType.SINGLE_CHOICE, ['Approve'],
    /* useDenyOption */ true,          // MUST be true for executable proposals
    opts.payer, /* voterWeightRecord */ undefined, proposalSeed,
  )

  await withAddSignatory(
    ixs, opts.programId, version, proposal, opts.tokenOwnerRecord,
    opts.authority, /* signatory */ opts.authority, opts.payer,
  )

  // Wrap each real instruction and insert it at option 0.
  for (let i = 0; i < opts.actions.length; i++) {
    await withInsertTransaction(
      ixs, opts.programId, version, opts.governance, proposal, opts.tokenOwnerRecord,
      opts.authority, /* index */ i, /* optionIndex */ 0,
      opts.holdUpSeconds,                 // SECONDS — 86400 = 24h
      [createInstructionData(opts.actions[i])], opts.payer,
    )
  }

  // >>> mandatory simulate gate (see sdk-reference.md) <<<
  const gate = await simulateGate(opts.connection, ixs, opts.payer)
  if (!gate.ok) throw new Error(`Refusing to submit — sim failed: ${JSON.stringify(gate.err)}`)

  if (opts.makeBinding) {
    const signatoryRecord = await getSignatoryRecordAddress(opts.programId, proposal, opts.authority)
    withSignOffProposal(
      ixs, opts.programId, version, opts.realm, opts.governance, proposal,
      /* signatory */ opts.authority, signatoryRecord, opts.tokenOwnerRecord,
    )
  }
  return { proposal, instructions: ixs } // sign + send in chunks after this returns
}
```

## Decisions you must get right

| Decision | Rule |
|---|---|
| `useDenyOption` | **`true`** for any proposal that carries instructions. With deny disabled the program **rejects `InsertTransaction`** — you'd get a non-binding survey. |
| `holdUpTime` | **Seconds**, `u32`. Must be ≥ the governance's `min_transaction_hold_up_time`. `86400` = 24h. Do not confuse with slots. |
| `proposalIndex` vs `proposalSeed` | V1/V2 → numeric `proposalIndex`, `proposalSeed=undefined`. V3 → `proposalIndex=undefined`, `proposalSeed=` a fresh `PublicKey`. |
| signatory before sign-off | `withAddSignatory` **must** precede `withSignOffProposal`, or sign-off fails. |
| voter-weight plugin | If the realm uses VSR/Civic, pass the `voterWeightRecord` and run `withUpdateVoterWeightRecord` first, or proposal/vote weight is wrong. See `voter-weight-plugins.md`. |
| draft vs binding | Skip `withSignOffProposal` to leave it as a **Draft** for review; add it to start voting. |
| atomicity | Multiple `InstructionData` in one `ProposalTransaction` execute atomically — group only what must succeed together. |

## Common action recipes

- **Treasury transfer** (SOL or SPL token) — the most common proposal. The transfer's
  authority is the **native treasury PDA**, not the governance account. Full recipe in
  `treasury-ops.md`.
- **Program upgrade via DAO** — wrap a BPF Upgradeable Loader `Upgrade` instruction
  whose upgrade authority is the governance PDA. This is the highest-risk action type;
  the analyst must verify the buffer (see `references/instruction-discriminators.md`).
- **Parameter/config change** — wrap your program's own admin instruction, signed by the
  governance PDA. Confirm the program's admin authority is actually the governance PDA
  first, or it will pass the vote and fail on execution.

## After submission — don't declare victory at "Succeeded"

Execution is **permissionless** after hold-up: anyone can call `withExecuteTransaction`.
But a CPI failure does **not** auto-flag the proposal — it can sit in `Executing`
forever (ghost proposal). After execution, read each `ProposalTransaction.execution_status`
independently; if one errored, the owner calls `FlagTransactionError`. Full failure-mode
list in `references/pitfalls.md`.
