# Testing Governance End-to-End (devnet & local)

Never let mainnet be the first place a governance flow runs. This file is the loop:
stand up a throwaway realm, run create → deposit → propose → vote → execute, and assert
the result — on devnet or a local validator.

## Option A — devnet via the Realms app + SDK

Fastest for a one-off check:
1. Create a test realm in the Realms app on **devnet** (`app.realms.today` → devnet), or
   programmatically with the SDK's realm-creation instruction. Use a throwaway community
   mint you control.
2. Airdrop devnet SOL to your payer (`solana airdrop 2 --url devnet`).
3. `withDepositGoverningTokens(...)` to give your wallet voting power (creates the
   `TokenOwnerRecord`).
4. Author a tiny proposal (e.g. a System `Transfer` of 0.001 SOL from the treasury) via
   `proposal-authoring.md`, **through the simulate gate**.
5. `withCastVote(... Approve)` to pass it.
6. After `holdUpTime` elapses, call `withExecuteTransaction(...)` and assert the
   recipient balance changed and each `ProposalTransaction.execution_status` is success.

## Option B — local validator (deterministic CI)

Clone the on-chain governance program into a local validator so tests are hermetic and
fast. Resolve the program account version at runtime; don't assume.

```bash
# Clone the shared governance program (and any plugin) from mainnet into local ledger:
solana-test-validator \
  --url https://api.mainnet-beta.solana.com \
  --clone GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw \
  --reset
# Point your client at http://127.0.0.1:8899 and run the same create→vote→execute flow.
```

- `--clone` copies the deployed program binary, so you exercise the **real** program
  logic and version — which resolves the "[OPEN] which binary version is live" question
  for your tests.
- For VSR/plugin realms, `--clone` the plugin program ID too.

## A minimal end-to-end assertion (sketch)

```ts
// 1. version
const v = await getGovernanceProgramVersion(connection, programId)
// 2. deposit -> TokenOwnerRecord
// 3. author proposal (System.transfer 1000 lamports from treasury) + SIMULATE GATE
// 4. signOff -> Voting
// 5. castVote Approve
// 6. wait holdUpTime (use a tiny value, e.g. 0–5s, on test config)
// 7. executeTransaction
// 8. assert: recipient lamports increased AND proposalTx.execution_status === success
//    AND proposal.state === Completed (NOT stuck in Executing)
expect(await balance(recipient)).toBeGreaterThan(before)
```

## What to assert (don't just "submit and hope")

- Program version resolved matches what you built against.
- The simulate gate **rejects** a deliberately malformed proposal (negative test).
- After execution, the proposal reaches `Completed`, **and** every
  `ProposalTransaction.execution_status` is success — catch ghost proposals in the test,
  not in production.
- For plugin realms: voting power comes from the `VoterWeightRecord`, and a member with
  zero locked stake has zero weight.
- Use a **small `holdUpTime`** in test config so the execute step doesn't block CI.

## Tips

- Keep a fixture script that spins up a fresh realm per test run — governance accounts
  are sticky (one Governance per governed program), so reuse causes cross-test bleed.
- Devnet RPC can be flaky; add retry/backoff around confirmations.
- Don't commit keypairs — `.gitignore` already excludes `*.json` wallet patterns.
