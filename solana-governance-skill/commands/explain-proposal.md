---
description: "Decode an existing SPL Governance proposal into plain language, run the red-flag checklist, reconcile against its (unvalidated) description, and give an approve-readiness verdict."
allowed-tools: [Read, Bash, WebFetch]
---

# /explain-proposal

Turn a proposal address into a clear, risk-labeled explanation a voter can act on.
Delegates to the `proposal-analyst` agent.

1. **Inputs.** Get the proposal address and the RPC/cluster. Open
   `skill/proposal-analysis.md` and `skill/references/instruction-discriminators.md`.

2. **Resolve version + fetch.** `getGovernanceProgramVersion` (read the program ID from
   the proposal's governance/realm), then `getProposal` and load the proposal's
   `ProposalTransaction` accounts.

3. **Decode every instruction.** For each `InstructionData`: identify `programId`, read
   the discriminator at the correct width (1B SPL Token, 4B System/BPF-loader-u32, 8B
   Anchor), decode operands, and map account roles. Use the program's IDL for Anchor
   instructions; if no IDL, identify the program but state you cannot decode the action.
   Decode **all** elements — they execute atomically.

4. **Run the red-flag checklist.** Unknown program IDs, BPF `Upgrade`/`SetAuthority`,
   SPL `SetAuthority`+`MintTokens`, `MintTo`, large/near-full treasury drains, bundled
   instructions, Token-2022 transfer-hook/permanent-delegate, self-dealing config changes.

5. **Reconcile.** Compare the decoded effect to the on-chain `description_link`. Any
   mismatch is itself a red flag — trust the bytes.

6. **Voting-power check (if asked).** In a VSR/plugin realm, compute true weight from
   `VoterWeightRecord`, not `governing_token_deposit_amount`.

7. **Verdict.** Output: what it does (one line per instruction), authority per CPI, timing
   (state, hold-up, voting/cool-off, permissionless execute), risk label (worst first),
   reconciliation result, and an **approve-readiness** note listing what to confirm and
   any **[VERIFY]** items. Never sign or vote — analysis only.
