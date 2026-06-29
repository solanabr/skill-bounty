# Common Failures — Symptom → Cause → Fix

A lookup catalog of the failures you actually hit shipping on Solana. Find the
**symptom** (the string in your logs or the `err` field), confirm the **cause**,
apply the **fix**. Deeper mechanics live in the cross-linked files.

> Decode an unfamiliar code first (`diagnose-errors.md`); confirm "won't land"
> vs "reverts" (`landing-transactions.md`). This file is the fast path once you
> recognize the symptom.

## Index

| Symptom (as it appears) | Class | Jump |
|---|---|---|
| `Blockhash not found` / block height exceeded | won't land | [#1](#1-blockhash-not-found--block-height-exceeded) |
| `Transaction was not confirmed in 30.00s…` / dropped | won't land | [#2](#2-transaction-was-not-confirmed--dropped) |
| `custom program error: 0x1` (SPL Token) | reverts | [#3](#3-custom-program-error-0x1-spl-token-insufficientfunds) |
| DEX slippage (Jupiter `0x1771`) | reverts | [#4](#4-dex-slippage-exceeded-jupiter-0x1771) |
| `insufficient funds for rent` / insufficient lamports | reverts | [#5](#5-insufficient-funds-for-rent--insufficient-lamports) |
| `Attempt to debit an account but found no record of a prior credit` | reverts | [#6](#6-attempt-to-debit-an-account-but-found-no-record-of-a-prior-credit) |
| `account already in use` | reverts | [#7](#7-account-already-in-use) |
| CPI `unauthorized signer or writable account` | reverts | [#8](#8-cross-program-invocation-with-unauthorized-signer-or-writable-account) |
| `Program failed to complete` / exceeded CUs | reverts | [#9](#9-program-failed-to-complete--exceeded-cus-limit) |
| `Signature verification failed` / missing signature | reverts | [#10](#10-signature-verification-failed--missing-required-signature) |
| `invalid account data` / Anchor `AccountNotInitialized` (3012) | reverts | [#11](#11-invalid-account-data--anchor-accountnotinitialized-3012) |
| `incorrect program id` / `ProgramAccountNotFound` | reverts | [#12](#12-incorrect-program-id--programaccountnotfound) |
| SPL transfer `could not find account` (no ATA) | reverts | [#13](#13-spl-transfer-could-not-find-account-recipient-has-no-ata) |
| `Transaction too large` (>1232 bytes) | rejected | [#14](#14-transaction-too-large) |
| `This transaction has already been processed` | benign | [#15](#15-this-transaction-has-already-been-processed) |

---

### 1. `Blockhash not found` / block height exceeded

**Symptom.** `Blockhash not found`; or the structured error
`{"BlockhashNotFound"}`; or a confirm loop that ends with *"block height
exceeded"* / *"TransactionExpiredBlockheightExceededError"*.

**Cause.** A legacy/v0 tx's `recentBlockhash` is valid for only **150 blocks
(~60–90s)**. The delay between building and sending (wallet prompt, multisig,
offline signing, a slow node) outran that window — or you fetched the blockhash
from a lagging RPC / the wrong cluster.

**Fix.** Fetch a fresh blockhash **with its expiry** and confirm against it;
rebuild if it dies. Use the **same RPC** to fetch and send.

```ts
const { blockhash, lastValidBlockHeight } =
  await connection.getLatestBlockhash("confirmed");
// build/sign with `blockhash`; in the send loop, stop+rebuild once
// (await connection.getBlockHeight("confirmed")) > lastValidBlockHeight
```

If the tx must outlive 150 blocks (offline/multisig/scheduled), use a **durable
nonce** instead. → blockhash lifecycle, the send+confirm loop, and durable
nonces are in `landing-transactions.md` §4–§5.

---

### 2. `Transaction was not confirmed` / dropped

**Symptom.** `Transaction was not confirmed in 30.00 seconds. It is unknown if
it succeeded or failed.`; or `sendTransaction` returns a signature but nothing
ever lands; fails only **under congestion**, fine when idle.

**Cause.** The leader dropped a low-priority tx, or the RPC stopped
rebroadcasting. Almost always a **missing explicit CU limit** and/or a **too-low
priority fee**, not a code bug — it simulates fine.

**Fix.** Set a CU limit from simulation, add a percentile-sized priority fee, and
drive your own rebroadcast loop.

```ts
import { ComputeBudgetProgram } from "@solana/web3.js";
const ixs = [
  ComputeBudgetProgram.setComputeUnitLimit({ units: cuLimit }),   // from sim +~15%
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: cuPrice }), // ~75th pct
  ...appIxs,
];
// then send with maxRetries:0 and rebroadcast every ~2s until confirmed/expired
```

→ Full fee/CU sizing, the `getRecentPrioritizationFees` percentile recipe, the
rebroadcast loop, and Jito are in `landing-transactions.md` §2–§7.

---

### 3. `custom program error: 0x1` (SPL Token `InsufficientFunds`)

**Symptom.** `Program Tokenkeg… failed: custom program error: 0x1`; structured
`{"InstructionError":[i,{"Custom":1}]}`. Confirm the throwing program is
**`TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`** (or Token-2022 `TokenzQd…`) —
`0x1` means something else in other programs.

**Cause.** SPL Token `InsufficientFunds`: the source token account's balance is
less than the transfer/burn amount. The #1 trap: **base units vs UI decimals**.
A USDC "1.0" is `1_000_000` base units (6 decimals); passing `1` transfers
0.000001 USDC, and passing a UI float where base units are expected under-/over-
shoots and trips `0x1`.

**Fix.** Always work in **base units**. Read the mint's `decimals` and scale.

```ts
import { getMint } from "@solana/spl-token";
const { decimals } = await getMint(connection, mint);
const amount = BigInt(Math.round(uiAmount * 10 ** decimals)); // base units
// safer: use transferChecked, which also asserts decimals match the mint
```

CLI sends in UI units (`spl-token transfer <MINT> 1.5 <DEST>`); the SDK transfer
ix takes **base units**. → SPL `TokenError` 0–19 table in `diagnose-errors.md`
§4.

---

### 4. DEX slippage exceeded (Jupiter `0x1771`)

**Symptom.** A swap reverts with `custom program error: 0x1771` thrown by the
Jupiter aggregator program — `SlippageToleranceExceeded` (decimal **6001**).
Related: `0x1781` (**6017**) `ExactOutAmountNotMatched` (slippage on exact-out);
`0x1788` (**6024**) `InsufficientFunds`; `0x1789` (**6025**)
`InvalidTokenAccount`. These are Jupiter-specific Anchor user codes (≥6000).

**Cause.** Between quoting and execution, the price moved past your slippage
tolerance, so the program's minimum-out guard fired and reverted (working as
intended — it protected you). Common with volatile/low-liquidity pairs or a
**stale quote**.

**Fix.** Refresh the quote right before sending, and raise slippage (or let
Jupiter set it dynamically):

```ts
// Jupiter swap API: prefer dynamic slippage over a hardcoded bps
const body = {
  quoteResponse,            // re-fetch /quote immediately before /swap
  userPublicKey,
  dynamicSlippage: true,    // Jupiter computes a safe bps per route
  // or: slippageBps: 100   // 100 bps = 1.0%  (raise in small steps)
};
```

Don't blanket-raise slippage to "make it work" — wide slippage invites MEV
sandwiching. Refresh the quote first; widen only as needed. → these are Anchor
`≥6000` user codes; decode any other DEX's code via its IDL,
`diagnose-errors.md` §3 & §6.

---

### 5. `insufficient funds for rent` / insufficient lamports

**Symptom.** `insufficient funds for rent`; structured
`{"InsufficientFundsForRent":{"account_index":i}}`; or `insufficient lamports
N, need M` from the System program when creating/funding an account.

**Cause.** Every account must hold a **rent-exempt minimum** (a function of its
data size) or the runtime rejects the tx. Either you funded a new account with
too few lamports, or an operation would **drain an existing account below** its
rent-exempt floor.

**Fix.** Compute the exact minimum for the account's size and fund to at least
that.

```ts
const lamports = await connection.getMinimumBalanceForRentExemption(space);
// e.g. SystemProgram.createAccount({ ..., lamports, space });
```

```bash
solana rent <SPACE_BYTES>        # shows rent-exempt minimum for that size
```

A bare 0-data account needs ~0.00089 SOL; a token account ~0.00204 SOL. Leave
that reserve when withdrawing — don't zero the account unless you're closing it.
→ `NotRentExempt` (SPL `0x0`) and System errors in `diagnose-errors.md` §4–§5.

---

### 6. `Attempt to debit an account but found no record of a prior credit`

**Symptom.** Preflight/simulation fails with exactly: *"Attempt to debit an
account but found no record of a prior credit."*

**Cause.** The account being debited (almost always the **fee payer**) has a
zero/empty on-chain record — it has never received SOL. Three usual reasons:
(a) brand-new keypair never funded; (b) **wrong cluster** — funded on devnet,
sending to mainnet (or vice versa); (c) fee payer set to the wrong pubkey.

**Fix.** Confirm the cluster, then confirm the balance of the *exact* fee payer
on *that* cluster.

```bash
solana config get                         # which cluster/RPC am I on?
solana balance <FEE_PAYER> --url devnet   # must be > 0 on the cluster you send to
solana airdrop 1 <FEE_PAYER> --url https://api.devnet.solana.com  # devnet only
```

On mainnet there is no airdrop — fund the payer from another wallet/exchange.
This maps to the runtime `AccountNotFound` TransactionError. →
`diagnose-errors.md` §2.

---

### 7. `account already in use`

**Symptom.** `account already in use`; or System program
`{"InstructionError":[i,{"Custom":0}]}` (`SystemError::AccountAlreadyInUse`); or
Anchor `init` failing because the target exists.

**Cause.** You tried to **create/initialize an account or PDA that already
exists** (e.g. re-running a one-time setup, or a PDA that was created in a prior
tx). `createAccount` to an address that already holds lamports/data fails.

**Fix.** Check existence first, or use an idempotent path.

```ts
const info = await connection.getAccountInfo(pda);
if (info) { /* already exists — skip creation, just use it */ }
```

- **ATAs:** use `createAssociatedTokenAccountIdempotent` (succeeds if it already
  exists).
- **Anchor:** use `init_if_needed` (enable the feature) instead of `init`, or
  branch on existence client-side.

Note this is distinct from the runtime `AccountInUse` *lock* error (account
write-locked by a concurrent tx) — that's transient, just retry. →
`diagnose-errors.md` §5 (System) and §2 (locks).

---

### 8. `Cross-program invocation with unauthorized signer or writable account`

**Symptom.** `Cross-program invocation with unauthorized signer or writable
account`; runtime `PrivilegeEscalation`.

**Cause.** A CPI tried to pass a **signer or writable privilege the caller never
had**. In a CPI, the callee can only use privileges the calling instruction was
granted. Usual roots: an account marked writable/signer in the *inner* ix but
not the *outer* one; or a **PDA signer** invoked without (or with wrong)
`invoke_signed` seeds.

**Fix.** Match privileges across the boundary; sign PDAs with their seeds.

```rust
// PDA must "sign" the CPI → pass the exact derivation seeds + bump
let seeds: &[&[u8]] = &[b"vault", authority.key.as_ref(), &[bump]];
invoke_signed(&ix, &account_infos, &[seeds])?;
```

Checklist: every account the inner ix needs as `mut`/signer is also `mut`/signer
on the outer ix; the PDA's `seeds` (+ `bump`) exactly match how it was derived
(Anchor `#[account(seeds=…, bump)]`). A seed/bump mismatch usually surfaces
instead as Anchor `2006 ConstraintSeeds`. → `diagnose-errors.md` §2 & §3.

---

### 9. `Program failed to complete` / exceeded CUs limit

**Symptom.** `Program failed to complete`; `Program failed to complete: exceeded
CUs meter at BPF instruction`; structured `ComputationalBudgetExceeded` or
`ProgramFailedToComplete`. Often **only under load** or on larger inputs.

**Cause.** The instruction ran past its compute-unit budget (default 200k×#ix,
1.4M max), or the program **panicked** (Rust `unwrap()` on `None`, arithmetic
overflow, out-of-bounds). Read the logs: a panic prints a `panicked at …` line;
a budget exhaustion prints `exceeded CUs`.

**Fix.**
- **Out of CU** → raise the limit (sized from simulation `unitsConsumed`):

  ```ts
  ComputeBudgetProgram.setComputeUnitLimit({ units: Math.ceil(consumed * 1.2) });
  ```
- **Panic** → it's a program bug, not a budget issue. Find the `panicked at`
  line in the logs and fix the source (guard the `unwrap`, use checked math).

→ CU sizing/estimation in `landing-transactions.md` §2;
`ProgramFailedToComplete` vs `ComputationalBudgetExceeded` in
`diagnose-errors.md` §2.

---

### 10. `Signature verification failed` / missing required signature

**Symptom.** `Signature verification failed`; `Transaction signature
verification failure`; structured `MissingRequiredSignature` or
`{"SignatureFailure"}`; or web3.js `Signature input … is missing`.

**Cause.** A required signer didn't sign, or signed a different message than was
sent. Common: forgot to add a keypair to `.sign([...])`; the **fee payer** isn't
set or isn't among the signers; an account marked `isSigner` that no key
signed; or the message was mutated after signing (re-sign after any edit).

**Fix.** Ensure `feePayer` is set and **every** account flagged as a signer is in
the signer list.

```ts
tx.sign([payer, ...otherRequiredSigners]); // all isSigner accounts must sign
// VersionedTransaction: pass the full signer array; partial-sign for multisig
```

Verify which accounts the message requires as signers (header
`numRequiredSignatures` / `account.isSigner`) and that each has a matching
keypair/wallet signature. → runtime `MissingRequiredSignature` in
`diagnose-errors.md` §2.

---

### 11. `invalid account data` / Anchor `AccountNotInitialized` (3012)

**Symptom.** `invalid account data for instruction` (runtime
`InvalidAccountData`); or Anchor `AnchorError … Error Code: AccountNotInitialized
… Error Number: 3012` (hex `0xBC4`).

**Cause.** A program got an account that **isn't initialized** (or is the wrong
shape/owner): the init tx never landed, the wrong address was derived/passed, or
you're reading before creating. `AccountNotInitialized` specifically = Anchor
expected an existing, owned, discriminator-matching account and found an empty
one.

**Fix.** Confirm the account exists, is owned by the expected program, and is the
right type **before** the instruction that consumes it.

```ts
const info = await connection.getAccountInfo(addr);
if (!info)            throw new Error("not initialized — run the init tx first");
if (!info.owner.equals(expectedProgramId)) throw new Error("wrong owner/program");
// re-derive PDAs with the SAME seeds + programId the program uses
```

Did the init transaction actually confirm? Are you on the right cluster? Is the
derived PDA address the one the program expects? → Anchor account-validation
codes (3002 discriminator, 3007 wrong owner, 3012 not init) in
`diagnose-errors.md` §3.

---

### 12. `incorrect program id` / `ProgramAccountNotFound`

**Symptom.** `incorrect program id for instruction` (runtime
`IncorrectProgramId`); or `Attempt to load a program that does not exist` /
`ProgramAccountNotFound`; Anchor `DeclaredProgramIdMismatch` (4100).

**Cause.** The program id in the instruction isn't deployed where you're sending.
Almost always **wrong cluster** (devnet id used on mainnet, or vice versa), a
typo'd program id, or an account passed where a program was expected.

**Fix.** Confirm the program is deployed on the cluster you're hitting.

```bash
solana config get                                  # current cluster
solana program show <PROGRAM_ID> --url mainnet-beta # exists? who's the owner?
```

Pin program ids per cluster in config (don't hardcode one across environments).
For Anchor, `declare_id!` must equal the deployed id (else `4100`). →
`ProgramAccountNotFound` (tx-level) and `IncorrectProgramId` (instruction-level)
in `diagnose-errors.md` §2.

---

### 13. SPL transfer `could not find account` (recipient has no ATA)

**Symptom.** `could not find account` / `TokenAccountNotFoundError` when
transferring SPL tokens; or the transfer ix fails because the destination token
account doesn't exist.

**Cause.** SPL token transfers go **token account → token account**, not to a
wallet. If the recipient never held this mint, their **Associated Token Account
(ATA) doesn't exist yet**, and you can't transfer into a non-existent account.

**Fix.** Create the recipient's ATA first (payer covers ~0.00204 SOL rent), then
transfer. Use the **idempotent** create so it's safe if the ATA already exists.

```ts
import {
  getAssociatedTokenAddress,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
} from "@solana/spl-token";

const ata = await getAssociatedTokenAddress(mint, recipient);
const ixs = [
  createAssociatedTokenAccountIdempotentInstruction(payer, ata, recipient, mint),
  createTransferCheckedInstruction(sourceAta, mint, ata, owner, amount, decimals),
];
```

CLI: `spl-token transfer <MINT> <AMT> <RECIPIENT> --fund-recipient` creates the
ATA as part of the send. → base-units gotcha in [#3](#3-custom-program-error-0x1-spl-token-insufficientfunds);
Anchor `3014 AccountNotAssociatedTokenAccount` in `diagnose-errors.md` §3.

---

### 14. Transaction too large

**Symptom.** `Transaction too large: N > 1232`; `encoded/raw transaction size
exceeds limit`; serialize throws before send.

**Cause.** A serialized Solana transaction must fit in **one 1232-byte packet**
(after signatures + message). Too many accounts/instructions, or too-large
instruction data, overflows it. Common when batching many transfers or composing
several CPIs in one tx.

**Fix.**
- Split into multiple transactions.
- Use **versioned (v0) transactions + Address Lookup Tables (ALTs)** to compress
  account keys to 1 byte each:

  ```ts
  // load ALT(s), then:
  const msg = new TransactionMessage({ payerKey, recentBlockhash, instructions })
    .compileToV0Message([lookupTableAccount]); // accounts referenced via the ALT
  ```

ALTs let a single tx reference far more accounts; create one with
`AddressLookupTableProgram.createLookupTable` and extend it with the addresses
you reuse. → see versioned-tx usage throughout `landing-transactions.md`.

---

### 15. `This transaction has already been processed`

**Symptom.** `This transaction has already been processed`; structured
`{"AlreadyProcessed"}` (a.k.a. `AlreadyProcessedError` /
`BlockhashNotFound`-adjacent on retry).

**Cause.** **Not a failure.** A tx with the same blockhash + same signers always
produces the **same signature**; once it lands, resending the identical bytes
returns this. Your rebroadcast loop did its job — one copy landed.

**Fix.** Treat it as success and **stop retrying**. Confirm the on-chain status
instead of re-sending.

```ts
const { value } = await connection.getSignatureStatuses([sig]);
// confirmationStatus "confirmed"/"finalized" with err === null → it succeeded
```

If you genuinely need to re-do the action, build a **new** tx (fresh
blockhash) — the duplicate is by design idempotent. → idempotent rebroadcast in
`landing-transactions.md` §5; `AlreadyProcessed` in `diagnose-errors.md` §2.

---

**Didn't match here?** Decode the raw code first (`diagnose-errors.md`), or if it
simulates clean but won't confirm, it's a landing problem
(`landing-transactions.md`). Validate the whole tx before resending with
`preflight-checklist.md`.

**Sources** (verify strings/codes against these):
[Jupiter common errors](https://dev.jup.ag/docs/swap/common-errors) ·
[Solana transaction confirmation/retry](https://solana.com/docs/advanced/retry) ·
[Solana SE: debit/no prior credit](https://solana.stackexchange.com/questions/1156) ·
[SPL Token ATA](https://spl.solana.com/associated-token-account) ·
[Anchor errors](https://github.com/coral-xyz/anchor/blob/master/lang/src/error.rs)
