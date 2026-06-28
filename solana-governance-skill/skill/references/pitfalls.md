# Pitfalls & Runtime-Verification Catalog

The failure modes that bite real DAOs, and the facts this skill deliberately does **not**
assert without runtime confirmation. Read this before shipping anything that signs.

## Critical failure modes (first-class warnings)

1. **Ghost proposals / silent CPI failure.** Solana does not propagate CPI errors back to
   the governance program, so a failed `ProposalTransaction` does **not** auto-move the
   proposal to `ExecutingWithErrors`. The owner must call `FlagTransactionError`.
   Otherwise it stays in `Executing` forever. **Always check each
   `ProposalTransaction.execution_status` independently — never infer health from
   `proposal.state`.**
2. **Wrong `programVersion` → silent layout corruption.** Passing a V1 flag to a V3
   program (or vice versa) builds malformed transactions that fail opaquely or encode the
   wrong accounts. Always `getGovernanceProgramVersion()` first.
3. **Unknown `programId` in `InstructionData`.** The governance PDA will CPI-sign into any
   program named. Anything off the allowlist is potentially malicious.
4. **BPF Loader `Upgrade` (u32 `3`).** Replaces program bytecode — highest risk. Verify
   `accounts[0]` (ProgramData) and that `accounts[2]` (buffer) is audited.
5. **BPF Loader `SetAuthority` (u32 `4`/`7`) to an unknown authority.** Permanent loss of
   DAO control over a program.
6. **SPL Token `SetAuthority` (u8 `6`) + `MintTokens(0)`.** Hands away unlimited mint
   power — critical.
7. **`useDenyOption=false` makes a non-binding survey.** The program rejects
   `InsertTransaction` on deny-disabled proposals. Executable proposals need
   `useDenyOption=true`.
8. **`holdUpTime` is SECONDS, not slots.** `86400` = 24h. Slot confusion (≈400ms) gives
   wildly wrong delays.
9. **`withAddSignatory` must precede `withSignOffProposal`.** Sign-off needs a signatory
   record or it fails.
10. **Use the native treasury, not the governance account, as authority** for mints,
    token accounts, and upgrade authority. The governance account can't sign arbitrary
    instructions; the treasury PDA can.
11. **Authority not transferred at creation.** If you don't transfer mint/program
    authority to governance when creating it, the original keypair keeps control —
    governance is cosmetic.
12. **V1/V2 vs V3 proposal id.** V1/V2 need numeric `proposalIndex`; V3 needs a
    `proposalSeed` (`PublicKey`) and `proposalIndex=undefined`.
13. **Deposits don't retroactively boost active votes.** Adding tokens mid-vote doesn't
    raise weight on that vote — relinquish then re-cast.
14. **Atomic instruction bundling.** Multiple `InstructionData` in one `ProposalTransaction`
    execute atomically — a malicious instruction can ride along with a benign one. Decode
    every element.
15. **`ExecutingWithErrors` is not terminal.** A flagged tx can re-execute if the error
    condition changes — don't treat it as `Completed`/`Cancelled`.
16. **V1 account resize.** `VoteRecordV2`/`ProposalTransactionV2` `reserved_v2` are only
    valid after V1 accounts are resized; reading them on un-resized V1 accounts yields
    garbage.
17. **`council_mint` is nested.** It's `realm.config.council_mint`, not
    `realm.council_mint`.
18. **Transitive dep conflicts.** `@realms-today/spl-governance` pins `borsh@^0.3.1` and
    `superstruct@^0.15.2`, which clash with modern Solana deps — pin/isolate or get silent
    deserialization failures. Do not pair with `@solana/web3.js` v2.x (peer-deps `^1.22`).
19. **`description_link` is unvalidated.** It can misrepresent the instructions. Decode the
    bytes and reconcile.
20. **Plugin realms hide true weight.** With VSR, `governing_token_deposit_amount` ≠ voting
    power. True weight is in `VoterWeightRecord`.

## Runtime-verification list — facts the skill HEDGES, does not assert

Treat each as **[VERIFY]/[OPEN]**: confirm against source/on-chain before depending on it.

1. Canonical program ID — **RESOLVED 2026-06**: the live program is the **double-P**
   `GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw` (mainnet `getAccountInfo` → executable,
   owner `BPFLoaderUpgradeab1e…`). The single-P variant `…xNjdXpPCVZw` that appears in some
   docs returns `null`. Still read the program ID from the realm you operate on — custom
   deployments have their own IDs.
2. Native treasury first seed literal — `b"native-treasury"` vs `b"treasury"`? Read
   `native_treasury.rs` (Mythic-Project fork). Prefer the SDK helper over manual derivation.
3. Generic governance PDA first seed — `b"account-governance"` vs `b"governance"`? Read
   `get_governance_address_seeds`.
4. Which binary version the live `GovER5…` program runs (v3.1.0 vs v4 logic). Resolve at
   runtime; for tests, `--clone` it.
5. `governance-idl-sdk` npm version / production-readiness — pre-production; don't pin a
   version. Prefer `@realms-today/spl-governance`.
6. `@realms-today/spl-governance` latest version — working assumption `0.3.33`; one source
   saw `0.3.32`. Check npm before pinning.
7. VSR **mainnet** program ID — only a devnet ID is confirmed. Read from the realm/repo.
8. `TransactionExecutionStatus` TS variant names (inferred `None/Success/Error`) — confirm
   from the installed types.
9. Whether the TS hold-up field is `holdUpTime` or `legacy` — confirm before parsing.
10. `Abstain` on-chain counting semantics — enum exists; runtime behavior unconfirmed.
11. `withRefundProposalDeposit` exact name — verify in SDK source before calling.
12. `@realms-today/spl-governance` ↔ web3.js v2.x compatibility — no v2 path found; assume
    incompatible.
13. Whether Mythic-Project deployed a distinct on-chain program superseding `GovER5…`.
14. Exact `getProgramAccounts` memcmp byte offsets for account-type filters — don't assert.
15. Whether `min_*_weight_to_create_proposal` checks raw deposit or plugin output.

> The point of this list is a quality signal, not a weakness: a production governance tool
> that *knows what it doesn't know* and tells the user to verify is safer than one that
> confidently hardcodes a stale program ID or PDA seed. When any of these is on the
> critical path, verify it in-session and report what you found.
