# Treasury Operations

A DAO's money lives at the **native treasury** PDA (for SOL) and at SPL token accounts
**owned by that treasury PDA**. Spending requires a passed proposal whose instructions
are signed by the governance PDA / treasury. This file covers deriving those addresses,
building safe transfers, and choosing between a full DAO and a Squads multisig.

## The two authorities — don't confuse them

| Authority | What it is | Use it as authority for… |
|---|---|---|
| **Governance account** | The on-chain rule-set PDA (`GovernanceV2`). | Signing CPIs *inside an executed proposal*. It **cannot** sign arbitrary ad-hoc transactions. |
| **Native treasury** | A dataless PDA owned by System Program, derived from the governance account. The DAO's "wallet". | Holding SOL; **owning** the DAO's token accounts; being the **mint authority / upgrade authority** for assets the DAO controls. |

> **Rule:** when something asks "who should own/control this?" (a token account, a mint,
> a program's upgrade authority), the answer is the **native treasury PDA**, not the
> governance account. Realms' own docs make this recommendation.

## Deriving the treasury

```ts
import { getNativeTreasuryAddress } from '@realms-today/spl-governance'
// Preferred: use the SDK helper so seeds stay correct across versions.
const treasury = await getNativeTreasuryAddress(programId, governance)

// The on-chain seeds are ["native-treasury", governance] ([VERIFY] the first seed
// literal against native_treasury.rs before hardcoding a manual PDA derivation).
```

- **SOL balance** lives directly at `treasury`.
- **SPL tokens** live in Associated Token Accounts whose **owner is `treasury`** — derive
  with `getAssociatedTokenAddress(mint, treasury, /* allowOwnerOffCurve */ true)` (the
  treasury is a PDA, so `allowOwnerOffCurve` must be `true`).

## Treasury transfer recipe (wrapped in a proposal)

A transfer is just a real instruction whose authority is the treasury PDA, wrapped via
`withInsertTransaction` (full authoring flow in `proposal-authoring.md`).

```ts
import { SystemProgram, PublicKey } from '@solana/web3.js'
import {
  createTransferCheckedInstruction, getAssociatedTokenAddress,
  getAssociatedTokenAddressSync, createAssociatedTokenAccountInstruction,
} from '@solana/spl-token'
import BN from 'bn.js'

// (A) Send SOL from the treasury:
const solIx = SystemProgram.transfer({
  fromPubkey: treasury,            // native treasury PDA signs via the executed proposal
  toPubkey: recipient,
  lamports: BigInt(amountLamports),
})

// (B) Send an SPL token (e.g. USDC/USDG) from the treasury:
const source = await getAssociatedTokenAddress(mint, treasury, true)
const dest   = await getAssociatedTokenAddress(mint, recipient, true)
const tokenIx = createTransferCheckedInstruction(
  source, mint, dest, /* authority */ treasury, BigInt(amount), decimals,
)
// If `dest` may not exist, prepend createAssociatedTokenAccountInstruction(payer, dest, recipient, mint)
// as an additional wrapped instruction so the atomic ProposalTransaction self-provisions it.
```

Then: `createInstructionData(...)` → `withInsertTransaction(...)` → **simulate gate** →
sign-off. Because execution is permissionless after hold-up, treat the simulate gate as
your last line of defense — once it's a signed-off proposal that passes, *anyone* can
execute it.

### Treasury safety checklist
- Recipient address double-checked (and ideally an existing, known account).
- Amount sanity vs treasury balance; flag near-full drains.
- For tokens: destination ATA exists or is created in the same atomic transaction.
- `allowOwnerOffCurve = true` everywhere the treasury PDA owns an ATA.
- Simulate gate passes (catches missing ATA, wrong decimals, insufficient balance).

## DAO vs Squads multisig — when to use which

Both let a group control funds. Choose by *who decides and how fast*:

| Use a **Squads v4 multisig** when… | Use a **full SPL Governance DAO** when… |
|---|---|
| A small, known set of signers (founders, core team) controls the treasury. | Token holders (or a council) should vote; membership is open/large. |
| You want fast, low-ceremony approvals (m-of-n) without on-chain voting periods. | You need formal voting: thresholds, quorum, veto, cool-off, hold-up, on-chain record. |
| Early-stage / pre-token, or operational ops accounts. | Post-token, community-owned protocols and grant programs. |
| You want a clean UI for time-locked spending and program upgrade authority. | You want token-weighted or VSR-weighted decisions. |

Common production pattern: **both** — the DAO governs high-stakes/protocol decisions,
while a Squads multisig holds an operational sub-treasury the DAO funds. (Squads detail
lives in the `squads` sibling skill; this skill covers the governance side.)

> Treasury actions never bypass the proposal flow. If a request implies moving DAO funds
> "directly," the correct answer is a proposal (or a Squads transaction if that's the
> controlling authority) — not a raw signed transfer.
