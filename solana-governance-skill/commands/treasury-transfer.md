---
description: "Build a DAO treasury transfer (SOL or SPL token) as a simulate-gated proposal, paying from the native treasury PDA. Resolves treasury addresses and self-provisions the destination ATA."
allowed-tools: [Read, Edit, Write, Bash]
---

# /treasury-transfer

Move funds out of a DAO treasury the only safe way: a proposal signed by the native
treasury PDA, gated on simulation. Builds on `/create-proposal`.

1. **Inputs.** Confirm: realm, governance, proposer `tokenOwnerRecord`, `authority`,
   `payer`, the **asset** (native SOL or a specific SPL mint + decimals), the **amount**,
   and the **recipient**. Open `skill/treasury-ops.md`.

2. **Derive treasury.** `getNativeTreasuryAddress(programId, governance)` for the DAO
   wallet. For tokens, derive the source ATA = `getAssociatedTokenAddress(mint, treasury,
   /* allowOwnerOffCurve */ true)` and the destination ATA likewise for the recipient.

3. **Build the transfer instruction(s).**
   - SOL → `SystemProgram.transfer({ fromPubkey: treasury, toPubkey: recipient, lamports })`.
   - SPL → `createTransferCheckedInstruction(source, mint, dest, treasury, amount, decimals)`.
   - If the destination ATA may not exist, prepend
     `createAssociatedTokenAccountInstruction(payer, dest, recipient, mint)` so the atomic
     ProposalTransaction self-provisions it.

4. **Safety checks.** Recipient double-checked; amount sane vs treasury balance (flag
   near-full drains); `allowOwnerOffCurve=true` for treasury ATAs; decimals correct.

5. **Wrap as a proposal.** Hand the instruction(s) to the `/create-proposal` flow:
   `createInstructionData` → `withInsertTransaction` (hold-up in seconds) inside the full
   `withCreateProposal`/`withAddSignatory` assembly.

6. **>>> SIMULATE GATE <<<** Simulate the whole array. If it fails (missing ATA, wrong
   decimals, insufficient balance, wrong authority), **STOP** and report — do not sign.

7. **Submit & summarize.** Sign-off (if binding), send, and return: amount, asset,
   recipient, source treasury, hold-up delay, and the reminder that execution is
   permissionless after hold-up and that each `execution_status` should be verified post-run.
