# Simulate & Read Logs

Reproduce a failure **without spending lamports**, then read the program logs to
pinpoint *which instruction* and *which program* failed. This is steps 1–2 of
the workflow; once you have a code/name, decode it in `diagnose-errors.md`.

> Golden rule: never debug by re-sending on mainnet. Simulate first.

---

## 1. `simulateTransaction`

Runs the tx against the current bank state on an RPC node and returns the same
`err`, `logs`, and compute usage it *would* produce on-chain — for free, with no
signature or fee required.

### The "debug without spending" pattern

Set **`sigVerify: false`** + **`replaceRecentBlockhash: true`**. This lets you
simulate an **unsigned** tx with a **stale/placeholder blockhash** and still get
real logs + CU. The node swaps in a fresh blockhash and skips signature checks.

> `sigVerify` and `replaceRecentBlockhash` are **mutually exclusive** — passing
> both `true` is rejected. For pure log/CU debugging you want
> `replaceRecentBlockhash: true` (so `sigVerify` stays `false`). Flip to
> `sigVerify: true` only when you specifically want to validate signatures.

### Raw RPC

```jsonc
// POST — encoding base64; tx need not be signed when sigVerify:false
{
  "jsonrpc": "2.0", "id": 1, "method": "simulateTransaction",
  "params": [
    "<BASE64_TX>",
    {
      "encoding": "base64",
      "sigVerify": false,
      "replaceRecentBlockhash": true,
      "commitment": "confirmed",
      "innerInstructions": true,
      "accounts": {
        "encoding": "base64",
        "addresses": ["<PUBKEY_A>", "<PUBKEY_B>"]
      }
    }
  ]
}
```

Config fields (all optional):

| Field | Use |
|---|---|
| `encoding` | `"base64"` (use this) or `"base58"` (deprecated/slow). |
| `sigVerify` | Verify signatures. Conflicts with `replaceRecentBlockhash`. Default `false`. |
| `replaceRecentBlockhash` | Node replaces the tx blockhash with a fresh one before simulating. Conflicts with `sigVerify`. Default `false`. |
| `commitment` | Bank state to simulate against: `processed`/`confirmed`/`finalized`. Default `finalized`. |
| `minContextSlot` | Only evaluate at/after this slot. |
| `innerInstructions` | Return CPI instructions made during execution. Default `false`. |
| `accounts` | `{ encoding, addresses: [...] }` — return **post-simulation** state of these accounts (verify a balance/field changed as expected). |

### Returned `value` shape

```jsonc
{
  "context": { "slot": 123456789 },
  "value": {
    "err": { "InstructionError": [2, { "Custom": 6001 }] }, // null if OK
    "logs": [
      "Program <id> invoke [1]",
      "Program log: Instruction: Swap",
      "Program <id> failed: custom program error: 0x1771"
    ],
    "unitsConsumed": 84213,            // total CU used (right-size the limit, §5)
    "returnData": {                    // present only if a program set return data
      "programId": "<pubkey>",
      "data": ["<base64>", "base64"]
    },
    "accounts": [ /* post-state for requested addresses, or null */ ],
    "innerInstructions": [ /* CPI groups, only if innerInstructions:true */ ],
    "replacementBlockhash": {          // present when replaceRecentBlockhash:true
      "blockhash": "<hash>", "lastValidBlockHeight": 0
    }
  }
}
```

- `err: null` + populated `logs` ⇒ the tx **would succeed**. If it still won't
  land on-chain, it's a fees/compute/blockhash issue → `landing-transactions.md`.
- `err` non-null ⇒ a real failure. Read `logs` (§2), decode `err` (`diagnose-errors.md`).
- `logs: null` ⇒ the tx was rejected *before* execution (bad blockhash, fee
  payer, account loading) — that's a **TransactionError**, not a program error.

### `@solana/web3.js` (v1)

The method is **overloaded** — the config object (`sigVerify`,
`replaceRecentBlockhash`, `accounts`) only applies to the **`VersionedTransaction`**
overload. The legacy `Transaction` overload takes `(tx, signers?, includeAccounts?)`
positionally instead, so always simulate a `VersionedTransaction`.

```ts
import { Connection, VersionedTransaction } from "@solana/web3.js";

const connection = new Connection("https://api.mainnet-beta.solana.com", "confirmed");

const sim = await connection.simulateTransaction(vtx /* VersionedTransaction */, {
  sigVerify: false,
  replaceRecentBlockhash: true,
  commitment: "confirmed",
  innerInstructions: true,
  accounts: { encoding: "base64", addresses: [tokenAccount.toBase58()] },
});

const { err, logs, unitsConsumed, returnData } = sim.value;
if (err) {
  console.error("FAILED:", JSON.stringify(err));
  console.error(logs?.join("\n"));      // ← read these (§2)
} else {
  console.log(`OK — ${unitsConsumed} CU`); // ← size CU limit (§5)
}
```

### `@solana/kit` (formerly web3.js v2)

Kit has no `connection` object — call the RPC method directly and encode the tx
yourself with `getBase64EncodedWireTransaction`. The method returns a pending
request; call `.send()`.

```ts
import { createSolanaRpc, getBase64EncodedWireTransaction } from "@solana/kit";

const rpc = createSolanaRpc("https://api.mainnet-beta.solana.com");
const wireTx = getBase64EncodedWireTransaction(tx); // tx need not be signed

const { value } = await rpc
  .simulateTransaction(wireTx, {
    encoding: "base64",            // MUST match the wire encoding
    sigVerify: false,
    replaceRecentBlockhash: true,
    commitment: "confirmed",
    innerInstructions: true,
  })
  .send();

if (value.err) console.error(value.err, value.logs);
else console.log("CU:", value.unitsConsumed);
```

For **CU sizing** specifically, kit also ships
`getComputeUnitEstimateForTransactionMessageFactory({ rpc })`, which simulates a
*message* and returns just the estimated units (see `landing-transactions.md` §2).

### CLI

There's no standalone `simulate` subcommand, but most send commands accept
`--dry-run` (alias for simulate-only, e.g. `solana transfer ... --dry-run`), and
you can inspect any landed tx's logs with `solana confirm -v <SIG>` (§4).

---

## 2. Reading program logs

Logs are a linear trace of the runtime entering/leaving each program. Read them
**top to bottom**; the failure is at the bottom, and the *cause* is the deepest
program still running when it failed.

### Line types

| Line | Meaning |
|---|---|
| `Program <id> invoke [n]` | Program `<id>` was entered at **call depth `n`**. `[1]` = a top-level instruction; `[2]+` = a CPI made by the program above it. |
| `Program log: <msg>` | A `msg!()` / `sol_log` from the program. Anchor logs `Instruction: <Name>` here on entry. |
| `Program data: <base64>` | Structured/binary log data (`sol_log_data`) — Anchor **events** are emitted as `Program data:`. Decode with the IDL. |
| `Program <id> consumed X of Y compute units` | This program used `X` of the `Y` CU available to it. |
| `Program return: <id> <base64>` | Program set return data. |
| `Program <id> success` | That invoke returned Ok and unwound one depth level. |
| `Program <id> failed: <reason>` | That invoke returned an error. `reason` is e.g. `custom program error: 0x1771`, `exceeded CUs`, or a panic message. |

### Finding WHICH instruction and WHICH program failed

1. Each top-level `invoke [1]` corresponds to **one instruction** in your
   message, **in order**. Count the `[1]` invokes: the *k*-th `[1]` is
   instruction index `k-1` (0-based) — matches the `i` in
   `InstructionError(i, …)`.
2. The **deepest** `invoke [n]` immediately *before* the `failed:` line is the
   program that actually threw. A `failed:` at `[2]` then another at `[1]` means
   a **CPI failed and the caller propagated it** — the `[2]` program is the real
   source.

```
Program JUP...   invoke [1]          ← instruction index 0 (top level)
  Program log: Instruction: Route
  Program Tokenkeg... invoke [2]     ← CPI into SPL Token (deepest = culprit)
    Program log: Instruction: Transfer
  Program Tokenkeg... failed: custom program error: 0x1   ← ACTUAL failure (Token InsufficientFunds)
Program JUP...   failed: custom program error: 0x1         ← caller just propagated it
```

Here the failing **instruction index is 0**, the failing **program is SPL Token**
(`Tokenkeg…`), and the code is `0x1` = `InsufficientFunds` → decode in
`diagnose-errors.md` §4. Don't be fooled by the outer `JUP…` failure; the inner
`[2]` line is the cause.

> Tip: `Program log: Instruction: <Name>` (Anchor) or the program's own
> `Instruction:` line tells you *which handler* ran — invaluable when one program
> is invoked several times in a tx.

---

## 3. Anchor log format

Anchor programs print a structured error block right before the `failed:` line:

```
Program <id> invoke [1]
Program log: Instruction: Swap
Program log: AnchorError occurred. Error Code: SlippageExceeded. Error Number: 6001. Error Message: Slippage tolerance exceeded.
Program <id> consumed 24310 of 200000 compute units
Program <id> failed: custom program error: 0x1771
```

Read it directly:

- **Error Code** — the variant name (`SlippageExceeded`). This is the human
  answer; you usually don't need the IDL once you see it.
- **Error Number** — decimal (`6001`); equals the hex in the `failed:` line
  (`0x1771`). `>= 6000` = user-defined; framework ranges are in `diagnose-errors.md` §3.
- **Error Message** — the `#[msg("…")]` string.

Two extra forms:

- **Account-constraint errors** add the offending account:
  `AnchorError caused by account: token_account. Error Code: ConstraintTokenMint. Error Number: 2014. …`
  → the *account name* is the field in your `#[derive(Accounts)]` struct that
  failed its constraint.
- **`require_eq!` / `require_keys_eq!`** dump the compared values on the next
  lines so you see *what didn't match*:

  ```
  Program log: AnchorError occurred. Error Code: ... Error Number: 6126. Error Message: ...
  Program log: Left:
  Program log: 5241
  Program log: Right:
  Program log: 124124124
  ```

  (`require_eq!` logs **Left/Right**, i.e. the two operands — not "expected/actual".)

Some builds prefix the block with the source location
(`AnchorError thrown in src/lib.rs:142.`) — useful for jumping to the failing line.

---

## 4. `getTransaction` (already-landed / failed txs)

For a tx that **already executed** (succeeded or failed on-chain), fetch its
recorded metadata by signature.

> **You MUST pass `maxSupportedTransactionVersion: 0`.** Without it, the call
> *throws* on any versioned (v0) transaction — which is most modern txs. This is
> the #1 `getTransaction` gotcha.

```ts
const tx = await connection.getTransaction(signature, {
  maxSupportedTransactionVersion: 0,
  commitment: "confirmed",            // confirmed | finalized
});
// or for human-readable parsed instructions:
const parsed = await connection.getParsedTransaction(signature, {
  maxSupportedTransactionVersion: 0,
});
```

Raw RPC: `encoding: "jsonParsed"` decodes well-known programs' instructions into
named fields.

```jsonc
{
  "jsonrpc": "2.0", "id": 1, "method": "getTransaction",
  "params": ["<SIG>", { "encoding": "jsonParsed", "maxSupportedTransactionVersion": 0 }]
}
```

Everything diagnostic lives under **`meta`** (returns `null` only if the tx isn't
found at this commitment yet):

| Field | What it gives you |
|---|---|
| `meta.err` | The structured error — same shape as simulation's `err` (`null` if it succeeded). Decode → `diagnose-errors.md`. |
| `meta.logMessages` | The **full program log** (§2). Read it exactly like a simulation's `logs`. |
| `meta.computeUnitsConsumed` | Total CU the tx actually burned (§5). |
| `meta.fee` | Fee paid in lamports (base + priority). |
| `meta.innerInstructions` | CPI instructions, grouped by the top-level index that triggered them. |
| `meta.preBalances` / `meta.postBalances` | Lamport balances before/after, indexed to `accountKeys` — see who paid/received. |
| `meta.preTokenBalances` / `meta.postTokenBalances` | SPL token balance deltas. |

```ts
if (tx?.meta?.err) {
  console.error("err:", JSON.stringify(tx.meta.err));
  console.error(tx.meta.logMessages?.join("\n"));
  console.error("CU:", tx.meta.computeUnitsConsumed);
}
```

---

## 5. Reading compute units → right-size the CU limit

Both `simulateTransaction` (`value.unitsConsumed`) and `getTransaction`
(`meta.computeUnitsConsumed`) report the **actual CU used**. Use it to set an
explicit `SetComputeUnitLimit` instead of the 200k-per-ix default:

```
cu_limit = ceil(unitsConsumed × 1.10–1.20)   // ~10–20% margin for state drift
```

Under-budgeting yields `ComputationalBudgetExceeded`; over-budgeting wastes
priority fee (charged on the *limit*, not usage) and lowers scheduling priority.
The full sizing + estimator recipe (web3.js & kit) is in
`landing-transactions.md` §2.

You can confirm a tx's *requested* budget vs *consumed* in the logs:
`Program ComputeBudget111… ` ixs set it; `consumed X of Y` shows the usage.

---

## 6. Worked example: failing tx → simulate → logs → pinpoint

A swap reverts on-chain. You have the signature.

**1) Pull the landed tx (or simulate a rebuilt copy):**

```bash
solana confirm -v <SIGNATURE>
```

```ts
const tx = await connection.getTransaction(sig, { maxSupportedTransactionVersion: 0 });
console.log(tx?.meta?.err);                 // { InstructionError: [0, { Custom: 6001 }] }
console.log(tx?.meta?.logMessages?.join("\n"));
```

**2) Read the logs:**

```
Program JUP6...        invoke [1]
Program log: Instruction: Route
Program AMM7...        invoke [2]
Program log: Instruction: Swap
Program log: AnchorError occurred. Error Code: SlippageExceeded. Error Number: 6001. Error Message: Slippage tolerance exceeded.
Program AMM7...        consumed 31204 of 168000 compute units
Program AMM7...        failed: custom program error: 0x1771
Program JUP6...        failed: custom program error: 0x1771
```

**3) Pinpoint:**

- **Instruction:** first (and only) `[1]` ⇒ message instruction **index 0**
  (matches `InstructionError[0, …]`).
- **Program:** deepest invoke before the failure is `AMM7…` at `[2]` ⇒ **the AMM
  program** threw it; `JUP6…` only propagated.
- **Error:** Anchor block says `Error Code: SlippageExceeded`, `Error Number:
  6001` (`= 0x1771`, user-defined since `>= 6000`).

**4) Route:** This is a *real* program error (not a landing issue). Cause +
fix → `diagnose-errors.md` §3 (Anchor user error 6001: re-quote and widen the
slippage/min-out before retrying). If instead `err` had been `null` here, the tx
*would* land and the problem is fees/compute/blockhash → `landing-transactions.md`.

---

**Quick algorithm:** `simulateTransaction` with `sigVerify:false` +
`replaceRecentBlockhash:true` (or `getTransaction` with
`maxSupportedTransactionVersion:0` for a landed tx) → read `err` + `logs` →
find the *k*-th `[1]` (= instruction index) and the **deepest invoke** before
`failed:` (= culprit program) → read the Anchor block / `custom program error:
0x…` → decode in `diagnose-errors.md`. Use `unitsConsumed` to size the CU limit.
