# SPL Governance Architecture

Everything a proposal touches is one of a small number of account types owned by the
SPL Governance program. Understand these and the lifecycle, and the rest of the skill
follows. **Prefer the TypeScript SDK to hand-deserializing these accounts** — the byte
layouts have version-specific quirks (see `references/pitfalls.md`).

## Program Identity

| Item | Value | Confidence |
|---|---|---|
| Shared Realms instance (mainnet) | `GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw` | **[VERIFIED] on-chain 2026-06** — `getAccountInfo` returns an executable account owned by `BPFLoaderUpgradeab1e…`. Note the **double-P** (`…xNjdXpP`**`PC`**`VZw`); the single-P variant that appears in some docs returns `null`. Still read the program ID from the realm you operate on. |
| Test instance | `GTesTBiEWE32WHXXE2S4XbZvA5CrEc4xs6ZgRe895dP` | [VERIFIED] |
| Program source (active) | `github.com/Mythic-Project/solana-program-library/tree/master/governance` | [VERIFIED] — the `solana-labs` governance module was archived ~early 2025 |
| TS SDK source (active) | `github.com/Mythic-Project/oyster` → `@realms-today/spl-governance` | [VERIFIED] |

> A DAO does **not** have to use the shared instance. Anyone can deploy their own copy
> of the governance program; that deployment has its own program ID. Always read the
> program ID from the realm you are operating on — do not assume `GovER5…`.

## Program Versions

`getGovernanceProgramVersion(connection, programId)` returns `1`, `2`, or `3`. **Call it
before building or decoding anything** — the SDK branches its account layouts and
instruction encodings on this value, and a mismatch silently corrupts transactions.

- **V1/V2** — legacy layouts. Proposals identified by a numeric `proposalIndex`.
- **V3** (on-chain release `v3.1.0`, Dec 2022) — adds: **veto** votes, council-specific
  rules (separate approval quorum / vote tipping / veto thresholds), proposal
  **cool-off** time, proposal **deposit** requirements, and non-transferable membership
  tokens. Proposals identified by a `proposalSeed` (a `PublicKey`), not an index.
- The `spl-governance` Rust crate is at `4.0.0` (Jan 2024), but **[OPEN]** which binary
  version the live shared program actually runs — do not assume v4 logic on-chain.
  Resolve the version at runtime rather than assuming.

## Core Account Model

```
Realm  ──┬── community_mint            (governance token)
         ├── config.council_mint?      (optional council token)   ← note: nested in config
         └── many Governance accounts
                    │  governed_account (a program / mint / token acct / or just a PDA seed)
                    │  config (thresholds, tipping, hold-up, cool-off…)
                    └── many Proposals
                            │  options[], vote_type, state
                            ├── SignatoryRecord(s)        (who must sign off to start voting)
                            ├── VoteRecord(s)             (one per voter, weight + choice)
                            └── ProposalTransaction(s)    (the executable payload)
                                       └── instructions: Vec<InstructionData>  ← signed by the Governance PDA

TokenOwnerRecord  ── a member's deposited governing tokens + delegate + vote counters
NativeTreasury    ── PDA with NO data, owned by System Program — the DAO's "wallet"
```

### Realm (`RealmV2`) — [VERIFIED] fields

`account_type`, `community_mint`, `config (RealmConfig)`, `reserved [u8;6]`,
`legacy1 (u16, unused since V3)`, `authority (Option<Pubkey>)`, `name (String)`,
`reserved_v2 [u8;128]`.

`RealmConfig` (embedded): `min_community_weight_to_create_governance (u64)`,
`community_mint_max_voter_weight_source`, `council_mint (Option<Pubkey>)`, plus
`legacy1/legacy2 (u8)` that formerly held the voter-weight-addin booleans.

> **Pitfall:** `council_mint` lives at `realm.config.council_mint`, **not**
> `realm.council_mint`. Code reading it top-level fails against V3+.

### Governance (`GovernanceV2`) — [VERIFIED] fields

`account_type`, `realm`, `governed_account`, `reserved1 (u32)`, `config
(GovernanceConfig)`, `reserved_v2`, `required_signatories_count (u8)`,
`active_proposal_count (u64, added in V3 — may be inaccurate after a V1/V2→V3 upgrade)`.

- `governed_account` is the thing this governance controls (a program, a mint, a token
  account) **or just a PDA seed** — the docs note "the account doesn't have to exist."
- There can only ever be **one** Governance account per governed program
  (ProgramGovernance).

`GovernanceConfig` (12 fields, [VERIFIED]): `community_vote_threshold`,
`council_vote_threshold`, `community_veto_vote_threshold`, `council_veto_vote_threshold`,
`community_vote_tipping`, `council_vote_tipping`, `min_community_weight_to_create_proposal
(u64)`, `min_council_weight_to_create_proposal (u64)`, `voting_base_time (u32, seconds)`,
`voting_cool_off_time (u32, seconds)`, `min_transaction_hold_up_time (u32, seconds)`,
`deposit_exempt_proposal_count (u8)`.

### Proposal (`ProposalV2`) — 28 fields, key ones [VERIFIED]

`governance`, `governing_token_mint`, `state (ProposalState)`, `token_owner_record`
(the proposer), `vote_type`, `options (Vec<ProposalOption>)`, `deny_vote_weight
(Option<u64>)`, `abstain_vote_weight (Option<u64>)`, `veto_vote_weight (u64)`,
`name`, `description_link`, and a set of lifecycle timestamps (`draft_at`,
`voting_at`, `executing_at`, `closed_at`, …).

> **`description_link` is not validated on-chain** and may lie about what the
> instructions do. Decode the bytes, never trust the description. (See
> `proposal-analysis.md`.)

### ProposalTransaction (`ProposalTransactionV2`) — the executable payload

`proposal`, `option_index (u8)`, `transaction_index (u16)`, a hold-up field (named
`legacy (u32)` in the current Rust fork; **use the SDK rather than reading this offset
by hand**), `instructions (Vec<InstructionData>)` — **signed by the Governance PDA the
proposal belongs to** — `executed_at`, `execution_status (TransactionExecutionStatus)`,
`reserved_v2 [u8;8]`.

- A single `ProposalTransaction` can hold **multiple** `InstructionData` that execute
  **atomically**. Decode and audit *every* element — a benign instruction can be bundled
  with a malicious one.
- `InstructionData { programId, accounts: AccountMetaData[], data: Uint8Array }`;
  `AccountMetaData { pubkey, isSigner, isWritable }`.

### TokenOwnerRecord (`TokenOwnerRecordV2`) — [VERIFIED] key fields

`realm`, `governing_token_mint`, `governing_token_owner`, `governing_token_deposit_amount
(u64)`, `outstanding_proposal_count (u8)`, `unrelinquished_votes_count (u64)`,
`governance_delegate (Option<Pubkey>)`, `version (u8)`.

> If the realm uses a voter-weight plugin (VSR), `governing_token_deposit_amount` is
> **not** the real voting power — see `voter-weight-plugins.md`.

### NativeTreasury — the DAO wallet

A PDA with **no data**, owned by the System Program. Derived from the Governance account
(seeds `["native-treasury", governance_pubkey]` — **[VERIFY]** the first seed literal
against `native_treasury.rs` before hardcoding). This is the address you fund and pay
from; **use it — not the Governance account — as the authority** for mints, token
accounts, and program upgrade authority. See `treasury-ops.md`.

## Proposal Lifecycle

`ProposalState` variants ([VERIFIED]): **Draft → SigningOff → Voting →** then a terminal
of **Succeeded / Defeated / Vetoed / Cancelled**, with executable proposals moving
**Succeeded → Executing → Completed** (or **ExecutingWithErrors**).

```
Draft ──(addSignatory, insertTransactions)──► SigningOff ──(signOff)──► Voting
   Voting ──► Succeeded ──(holdUpTime elapses)──► Executing ──► Completed
   Voting ──► Defeated | Vetoed | Cancelled            └─► ExecutingWithErrors
```

Behavior that surprises people ([VERIFIED]):

- **Vote tipping** can end voting *before* `voting_base_time` elapses once the threshold
  is mathematically decided.
- **Cool-off** (`voting_cool_off_time`): during this tail window only **deny/veto**
  votes are accepted — no new approvals.
- A **veto** reaching threshold in a single vote can finalize straight to `Vetoed`.
- **Survey proposals** (no instructions + deny option disabled) skip `Succeeded` and go
  directly to `Completed`.
- `withExecuteTransaction` is **permissionless** once `holdUpTime` (in **seconds**) has
  elapsed — *any* wallet can trigger execution. Don't assume the proposer executes.
- **Ghost proposals:** Solana can't propagate CPI errors back to the governance program,
  so a failed instruction does **not** auto-move the proposal to `ExecutingWithErrors`.
  The owner must call `FlagTransactionError` manually; otherwise it sits in `Executing`
  forever. Always check each `ProposalTransaction.execution_status` independently — never
  infer health from `proposal.state` alone. This is the single most important operational
  fact in this skill (full treatment in `references/pitfalls.md`).
