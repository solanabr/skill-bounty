# Proposal Analysis — decode, explain, risk-assess

Before anyone votes, a proposal should be decoded from raw `InstructionData` into a
plain-language statement of *exactly what executes and on whose authority* — because the
on-chain `description_link` is **not validated** and can lie. This is the work of the
`proposal-analyst` agent and the `/explain-proposal` command.

## Fetch path

```ts
import { getProposal, getGovernanceAccounts, getRealm } from '@realms-today/spl-governance'

const programVersion = await getGovernanceProgramVersion(connection, programId)
const proposal = await getProposal(connection, proposalPubkey)
// Then load the ProposalTransaction accounts for this proposal and read each
// .instructions[] element (InstructionData). Decode each per
// references/instruction-discriminators.md.
```

## The analysis output (always produce all five)

1. **What it does** — one line per instruction, in plain language ("Transfers 5,000
   USDC from the DAO treasury to `<addr>`"; "Upgrades program `<id>` to buffer `<id>`").
2. **Authority** — does the **governance PDA** or the **native treasury** sign each CPI?
   Confirm the signing authority actually controls the target resource.
3. **Timing** — current `state`, `holdUpTime` (seconds) before execution is possible,
   voting window / cool-off, and that execution is **permissionless** after hold-up.
4. **Risk label** — per the red-flag checklist below, with the single highest risk first.
5. **Description reconciliation** — does the decoded effect match `description_link`?
   Call out any mismatch as a red flag of its own.

## Red-flag checklist (run every time)

| Flag | Why it matters |
|---|---|
| **Unknown `programId`** (not on an allowlist) | The governance PDA will CPI-sign into *any* program named. Unknown ⇒ treat as potentially malicious. |
| **BPF Loader `Upgrade` (u32 `3`)** | Replaces program bytecode — the highest-risk action. Verify ProgramData target + audited buffer. |
| **BPF Loader `SetAuthority` (u32 `4`/`7`)** | Hands over upgrade authority. New authority not the gov PDA/known multisig ⇒ permanent loss of control. |
| **SPL Token `SetAuthority` (u8 `6`) + `MintTokens(0)`** | Hands away unlimited mint power. Critical. |
| **SPL Token `MintTo` (u8 `7`)** | Inflates supply. Check amount + destination. |
| **Large / full treasury outflow** | Transfer amount near the treasury balance, or to a fresh/unknown address. |
| **Token-2022 transfer hook / permanent delegate on a treasury asset** | Can intercept or seize funds. |
| **Multiple instructions bundled atomically** | A benign instruction can hide a malicious sibling — decode *every* element of the `Vec`. |
| **`description_link` ≠ decoded effect** | The human story doesn't match the bytes. Trust the bytes. |
| **Authority mismatch** | The signer (gov PDA / treasury) does not actually own the resource it targets — the proposal will pass then fail on execution. |
| **Self-dealing governance config change** | Lowering thresholds, shortening hold-up, or removing the council to ease a follow-up capture. |

## Health diagnosis — "why is our proposal stuck in Executing?"

The most common support question. The cause is almost always a **ghost proposal**: an
instruction's CPI failed, but Solana doesn't propagate CPI errors to the governance
program, so the proposal was never auto-moved to `ExecutingWithErrors`.

Diagnose:
1. Read each `ProposalTransaction.execution_status` **independently** — never infer
   health from `proposal.state`.
2. If one is unexecuted/errored, simulate that instruction against current chain state to
   find the real failure (missing ATA, insufficient balance, changed authority, expired
   condition).
3. Remediation: the proposal owner calls `FlagTransactionError` so the failed transaction
   is moved to an explicit error state (`ExecutingWithErrors`) and the proposal stops
   masquerading as still-executing — or, if the error condition has since changed, the
   permissionless `executeTransaction` can simply be retried (a flagged tx is **not**
   terminally blocked; it can re-execute).

## Voting-power sanity check

If the realm uses a voter-weight plugin (VSR), the "tokens deposited"
(`TokenOwnerRecord.governing_token_deposit_amount`) is **not** the real voting power —
true weight comes from `VoterWeightRecord` accounts. When assessing whether a proposal
*can* pass, compute weight via the plugin, not raw deposits. See `voter-weight-plugins.md`.

> Analysis never signs anything. Its job is to make the bytes legible and the risks
> explicit so a human can vote. When a fact needed for the verdict is **[VERIFY]/[OPEN]**
> (e.g. an unverified third-party program's semantics), say so rather than guessing.
