# Distributor Treasury & Authority Design

The treasury holds investor funds (the payout pool or the asset escrow). Its authority model *is* the security of the distribution. Two non-negotiables: **PDA-owned token accounts** for program-controlled escrow, and a **multisig** for any human-controlled authority.

---

## Authority separation

Split authorities so no single key can both move funds and rewrite the rules:

| Authority | Holds power to | Should be |
|-----------|----------------|-----------|
| **Mint authority** | Issue new asset units | Issuer; revoke when supply is final |
| **Freeze authority** | Freeze/thaw holder accounts (onboarding) | Transfer agent — **Squads multisig** |
| **Permanent delegate** | Clawback/force-transfer | **Squads multisig** (high-trust) |
| **Treasury authority** | Move the payout pool | **Squads multisig** (push model) |
| **Distributor admin** | Set root, trigger clawback | **Squads multisig** (claim model) |
| **Fee payer / operator** | Pay tx fees, run scripts | Hot key, **funds-only** — never an asset authority |

The script-running hot key should be able to pay fees and submit pre-authorized transactions, but the *authority* that signs value movement should be the multisig. In the push model, that means proposing batches to the multisig or using a delegated, capped spend — never handing the treasury's owning key to a script.

---

## PDA-owned treasury (claim model)

For a claim distributor, the treasury ATA is owned by a **PDA of the distributor program**, so only the program (via verified claims/clawback) can move funds — no human key can drain it.

```typescript
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";

// Distributor PDA owns its treasury ATA.
const [distributor] = PublicKey.findProgramAddressSync(
  [Buffer.from("distributor"), mint.toBuffer(), Buffer.from(campaignId)], programId);

const treasuryAta = getAssociatedTokenAddressSync(
  payoutMint, distributor, true /* allowOwnerOffCurve: PDA */, TOKEN_PROGRAM_ID);
```

Fund `treasuryAta` with exactly `total_amount` (claim) or ≥ `Σ payouts` (push). The program transfers out by signing with the PDA seeds. Investor funds are never under a single human key.

---

## Squads multisig (human-controlled authorities)

For freeze authority, permanent delegate, treasury authority, and distributor admin, use **Squads** (the standard Solana multisig):

- Create a Squads multisig; use its **vault PDA** as the authority on the mint / distributor.
- Require an `m-of-n` threshold appropriate to the asset's size (e.g. 3-of-5 for a real fund).
- Distribution runs become **proposals**: the operator builds the batch/clawback tx, members approve, then it executes. Slower by design — that is the point for regulated value.
- Keep the operator/fee-payer key *outside* the multisig so day-to-day ops don't need quorum, but no single key can move principal.

---

## Accounting

- **Pre-flight assert**: treasury balance ≥ required total before any send; abort otherwise.
- **Single-purpose treasury per campaign**: derive a fresh distributor/treasury per distribution (campaign id in seeds) so balances and reconciliation are isolated and a stuck campaign can't touch another.
- **Top-up, don't recycle**: fund per campaign; sweep leftovers via the explicit clawback/reclaim path, not by reusing a balance.
- **Reconcile** at the end: `funded == paid + unclaimed/reclaimed`. Persist to the manifest (see [receipts-audit.md](receipts-audit.md)).

---

## Pitfalls

- Single hot key as treasury/freeze/permanent-delegate authority → that key is a total-loss vector. Multisig it.
- Handing the treasury's owning key to an automation script → the script's host is now a custodian. Use proposals or capped delegation.
- Reusing one treasury across campaigns → tangled accounting, cross-campaign blast radius.
- `allowOwnerOffCurve: false` when deriving a PDA-owned ATA → wrong address / failure.
- Forgetting rent for the treasury ATA and new recipient ATAs → mid-run insolvency.

## Resources
- Squads (multisig): https://squads.so/  · docs: https://docs.squads.so/
- PDAs: https://solana.com/docs/core/pda
- Associated Token Account program: https://spl.solana.com/associated-token-account
- See [compliance-gating.md](compliance-gating.md) for which authorities map to which control.
