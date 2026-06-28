# Voting Parameters & Voter-Weight Plugins

Two related topics: the **voting rules** baked into a Governance's config, and the
**voter-weight plugins** that can override how raw token balances translate into votes.

## Voting parameters (`GovernanceConfig`)

Set per Governance account. The ones you actually tune:

| Field | Meaning | Gotcha |
|---|---|---|
| `community_vote_threshold` / `council_vote_threshold` | Approval threshold for each electorate (e.g. 60% supply). | Community and council are configured **separately** (V3). |
| `community_veto_vote_threshold` / `council_veto_vote_threshold` | Threshold for a **veto** (V3). | A council often vetoes community proposals; set deliberately. |
| `community_vote_tipping` / `council_vote_tipping` | Whether voting can end **early** once mathematically decided. | Tipping can finalize before `voting_base_time` — design for it. |
| `voting_base_time` (u32 s) | Length of the voting window. | Seconds. |
| `voting_cool_off_time` (u32 s) | Tail window where **only deny/veto** votes count. | New approvals are rejected during cool-off. |
| `min_transaction_hold_up_time` (u32 s) | Minimum delay between pass and executability. | A proposal's `holdUpTime` must be ≥ this. Seconds. |
| `min_community_weight_to_create_proposal` / `min_council_weight…` | Weight needed to *create* a proposal. | With a plugin, "weight" is plugin output, not raw deposit ([VERIFY]). |
| `deposit_exempt_proposal_count` (u8) | How many proposals a member can create before a refundable deposit is required (V3 anti-spam). | — |

> Set thresholds and vetoes with capture-resistance in mind: very low thresholds, no
> council veto, or a tiny hold-up make a governance-config-change proposal a vector for
> hostile takeover. The `proposal-analyst` flags self-dealing config changes.

## The voter-weight plugin model

By default, 1 deposited governing token = 1 vote. A **voter-weight addin** replaces that
with arbitrary logic (lockup multipliers, NFT membership, quadratic, gated identity).
The realm config references the plugin; voting then requires writing a
`VoterWeightRecord` (and sometimes a `MaxVoterWeightRecord`) the governance program reads.

Mechanics ([VERIFIED]):
- The realm's config carries the community/`max` voter-weight addin program references.
- To vote, the client first calls the plugin's **`UpdateVoterWeightRecord`** (in the
  **same transaction** as `CastVote`), which writes the caller's current weight.
- `withCastVote` / `withCreateProposal` then take the `voterWeightRecord` (and
  `maxVoterWeightRecord`) pubkeys so the program uses plugin weight, not raw deposits.

**Critical consequence:** in a plugin realm, `TokenOwnerRecord.governing_token_deposit_amount`
is **not** the real voting power. Any "can this pass?" / "what's our weight?" analysis
must compute from `VoterWeightRecord`, not deposits.

## Plugin landscape (2026) — be honest about maturity

| Plugin | Purpose | Status | Source |
|---|---|---|---|
| **Voter Stake Registry (VSR)** | Vote-escrow: lockup-duration multipliers on voting power. Used by major DAOs. | **Production-stable** | `github.com/blockworks-foundation/voter-stake-registry`; client `@blockworks-foundation/voter-stake-registry-client` |
| Civic / gateway | Identity-gated voting. | **Beta / experimental** — `@civic/governance-program-library` resolved to a `…beta…` tag. | governance-ui deps |
| Quadratic voting, NFT voting | Alt weighting schemes. | Varies; treat as experimental unless a specific deployment is confirmed. | governance-program-library |

> **[OPEN] / [VERIFY] — do not assert:**
> - VSR **mainnet** program ID — only a devnet example ID is confirmed
>   (`4Q6WW2ouZ6V3iaNm56MTd5n2tnTm4C5fiH8miFHnAFHo`). Read the mainnet ID from the
>   realm's config or the VSR repo before using it.
> - Whether `min_*_weight_to_create_proposal` checks raw deposit or plugin output.
> - Exact plugin client versions — confirm on npm before pinning.

## VSR in practice

```ts
// Sketch — confirm exact client API against the installed package version.
import { VsrClient } from '@blockworks-foundation/voter-stake-registry-client'
// 1. Resolve the realm's VSR registrar + the member's voter PDA.
// 2. Build UpdateVoterWeightRecord for the member.
// 3. Prepend it to the same tx as withCastVote, passing voterWeightRecord.
```

When advising on a VSR realm:
- Real voting power = function of **amount locked × lockup multiplier**, not deposit.
- Increasing/decreasing a lockup changes weight; weight updates require a fresh
  `UpdateVoterWeightRecord`.
- Depositing more tokens does **not** retroactively raise weight on an *active* vote —
  the voter must relinquish and re-cast (see `references/pitfalls.md`).
