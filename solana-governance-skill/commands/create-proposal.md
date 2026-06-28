---
description: "Author an executable SPL Governance proposal end-to-end, gated on a mandatory pre-submission simulation. Never signs a proposal whose simulation fails."
allowed-tools: [Read, Edit, Write, Bash]
---

# /create-proposal

Build a proposal that simulates clean before it is submitted. Follow these steps; do not
skip the simulate gate.

1. **Gather inputs.** Confirm: RPC `connection`/cluster, the realm, governance, the
   proposer's `tokenOwnerRecord`, `governingTokenMint`, the `authority` keypair/pubkey,
   `payer`, and the **action(s)** the DAO should execute (treasury transfer, program
   upgrade, config change…). If any are missing, ask before proceeding. Open
   `skill/proposal-authoring.md`.

2. **Resolve program facts.** Call `getGovernanceProgramVersion(connection, programId)`.
   Read the program ID from the realm — do not assume `GovER5…`. Note the version; it
   drives `proposalIndex` (V1/V2) vs `proposalSeed` (V3).

3. **Build the real action instruction(s).** For a treasury transfer, derive the native
   treasury PDA and build the System/SPL-token transfer per `skill/treasury-ops.md`.
   Confirm the signing authority (governance PDA / treasury) actually controls the target.

4. **Assemble the proposal.** In one instruction array: `withCreateProposal`
   (`useDenyOption=true`) → `withAddSignatory` → for each action
   `createInstructionData` + `withInsertTransaction` (`holdUpTime` in **seconds**,
   ≥ governance min). Plugin realm? Add `withUpdateVoterWeightRecord` and pass
   `voterWeightRecord`. (Signatures: `skill/references/sdk-reference.md`.)

5. **>>> SIMULATE GATE (mandatory) <<<** Run `simulateGate(connection, instructions, payer)`
   over the **whole** array. If `!ok`, **STOP**: report `err` + the last few `logs`,
   explain the likely cause, and do **not** sign. Only on `ok` continue.

6. **Decide draft vs binding.** If the user wants review first, leave it as a Draft. To
   start voting, append `withSignOffProposal` (requires the signatory from step 4).

7. **Sign & send.** Sign and send in chunks (e.g. chunkBy=2) for large proposals. Return
   the proposal address and a summary: what executes, on whose authority, hold-up delay,
   and that execution is **permissionless** after hold-up.

8. **Post-submit note.** Remind the user to verify, after execution, that every
   `ProposalTransaction.execution_status` is success (ghost-proposal check) — don't trust
   `proposal.state` alone.
