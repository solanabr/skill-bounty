# Landing Transactions

You reached this file because the tx **simulates fine but won't confirm**, gets
**dropped under congestion**, or expires with *"Transaction was not confirmed /
blockhash expired"*. This is not an error to decode — it's a **fees + compute +
blockhash + retry** problem. Fix it in that order.

> Rule of thumb: don't blindly bump fees. Most "won't land" issues are a missing
> explicit compute-unit limit or a stale blockhash, not a too-low tip.

---

## 1. Why transactions get dropped

A correctly-built, fully-signed tx can still never confirm. The usual causes:

| Cause | Symptom | Fix |
|---|---|---|
| **Stale blockhash** | "Blockhash not found", expires after ~60–90s | Fetch fresh `getLatestBlockhash`, track `lastValidBlockHeight` (§4) |
| **Priority fee too low** under load | Lands when idle, dropped during congestion | Add a compute-unit price sized from recent fees (§2, §3) |
| **No explicit CU limit** | Tx reserves 200k×#ix, scheduler deprioritizes it | Always `SetComputeUnitLimit` from simulation (§2) |
| **Leader drops it** | Sent OK, never appears | Rebroadcast loop until confirmed/expired (§5) |
| **RPC not forwarding** | `sendTransaction` returns a sig, nothing on-chain | Use a reliable RPC; set `maxRetries`, manual rebroadcast (§5) |
| **Preflight on a stale node** | "Blockhash not found" from a lagging RPC | Same RPC for blockhash + send; commitment-match (§4) |

---

## 2. Compute Budget program

Every tx has a compute budget. If you don't set one, the validator assumes
**200,000 CU per instruction**, summed across instructions, **capped at 1,400,000 CU
(1.4M) per transaction**. Reserving more than you use makes the scheduler treat
your tx as heavier and lower priority. So: **always set an explicit limit sized
from simulation.**

Two instructions, both from the Compute Budget program:

- `SetComputeUnitLimit { units }` — the max CU your tx may consume.
- `SetComputeUnitPrice { microLamports }` — price per CU, in **micro-lamports**
  (1 lamport = 1e6 micro-lamports). This is what creates the **priority fee**.

### Priority fee formula

```
priority_fee (lamports) ≈ CU_limit × CU_price (µlamports) / 1_000_000
```

Example: limit 200,000 CU × price 10,000 µlamports = 2,000,000,000 µlamports
= **2,000 lamports** (= 0.000002 SOL) on top of the 5,000-lamport base signature
fee. Note the fee is charged on the **limit you set**, not the units actually
consumed — another reason to size the limit tightly.

### Size the limit from simulation

Simulate, read `unitsConsumed`, add ~**10–20% margin** (account state can shift
the real cost slightly), then set that as the limit.

```ts
// @solana/web3.js (v1)
import {
  ComputeBudgetProgram, Connection, Transaction, TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

// 1) simulate the tx WITHOUT compute-budget ixs to learn real usage
const sim = await connection.simulateTransaction(vtx, { sigVerify: false });
const consumed = sim.value.unitsConsumed ?? 200_000;
const cuLimit = Math.ceil(consumed * 1.15); // ~15% margin

// 2) rebuild with explicit budget ixs FIRST in the instruction list
const ixs = [
  ComputeBudgetProgram.setComputeUnitLimit({ units: cuLimit }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: cuPrice }),
  ...yourInstructions,
];
```

Order matters: put the Compute Budget instructions **before** your program
instructions.

### @solana/kit

`@solana/kit` (formerly web3.js v2) automates the estimate. Instruction builders
live in `@solana-program/compute-budget`; `units` must be 0–1,400,000.

```ts
import {
  createSolanaRpc, pipe, createTransactionMessage,
  appendTransactionMessageInstructions, prependTransactionMessageInstructions,
  getComputeUnitEstimateForTransactionMessageFactory,
} from "@solana/kit";
import {
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
} from "@solana-program/compute-budget";

const rpc = createSolanaRpc("https://api.mainnet-beta.solana.com");
const getCuEstimate =
  getComputeUnitEstimateForTransactionMessageFactory({ rpc });

// estimate (simulates; injects a temporary SetComputeUnitLimit if missing)
const units = await getCuEstimate(txMessage);

const withBudget = prependTransactionMessageInstructions(
  [
    getSetComputeUnitLimitInstruction({ units: Math.ceil(units * 1.15) }),
    getSetComputeUnitPriceInstruction({ microLamports: cuPrice }),
  ],
  txMessage,
);
```

### CLI

```bash
solana program ... --with-compute-unit-price <µLAMPORTS>
# inspect a tx's budget ixs:
solana confirm -v <SIGNATURE>
```

---

## 3. Estimating the priority fee (`cuPrice`)

Goal: pay enough to land during current contention, **no more**. Three sources,
all returning **micro-lamports per CU**:

### a) Native RPC: `getRecentPrioritizationFees`

Returns recent per-slot fee samples. Pass up to **128 writable account
addresses** to filter to fees paid by txs touching *your* hot accounts (a much
better signal than the global feed).

```ts
const samples = await connection.getRecentPrioritizationFees({
  lockedWritableAccounts: [hotMarketPubkey], // accounts your tx writes
});
const fees = samples.map((s) => s.prioritizationFee).sort((a, b) => a - b);
const p = (q: number) => fees[Math.floor(fees.length * q)] || 0;
const cuPrice = Math.max(p(0.75), 1); // 75th percentile, floor at 1
```

Pick a **percentile, not the max**: ~50th for normal, ~75th when busy, ~90th+
only for a contested account (NFT mint, hot AMM pool). The max sample is usually
one whale overpaying — copying it is how you overpay.

### b) Provider estimators (better — they aggregate + model)

- **Helius `getPriorityFeeEstimate`** — pass either a serialized `transaction`
  (recommended; it derives all writable accounts) or `accountKeys`, plus
  `options.priorityLevel` (`Min`/`Low`/`Medium`/`High`/`VeryHigh`/`UnsafeMax`).
  Returns `priorityFeeEstimate` in µlamports/CU. `includeAllPriorityFeeLevels:
  true` returns every level; `lookbackSlots` tunes the window.

  ```ts
  const { result } = await fetch(HELIUS_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: "1", method: "getPriorityFeeEstimate",
      params: [{
        transaction: base58SerializedTx,   // or { accountKeys: [...] }
        options: { priorityLevel: "High" },
      }],
    }),
  }).then((r) => r.json());
  const cuPrice = Math.ceil(result.priorityFeeEstimate); // µlamports/CU
  ```

- **Triton / QuickNode** expose similar percentile estimator endpoints; if your
  RPC provider has one, prefer it over the raw native call.

---

## 4. Blockhash lifecycle

A legacy/v0 tx references a `recentBlockhash`. It is valid for only **150 blocks
(~60–90s, ~80s typical)**. After that the cluster rejects it permanently — this
is the #1 "won't land" cause when there's a delay between build and send (wallet
prompts, multisig, offline signing).

Always fetch **both** values and keep them together:

```ts
const { value: { blockhash, lastValidBlockHeight } } =
  await connection.getLatestBlockhash("confirmed");
```

Confirm using the **`lastValidBlockHeight` strategy**: keep resending until
either the tx confirms or the cluster's block height passes
`lastValidBlockHeight` — at which point the blockhash is dead and you must
rebuild with a fresh one. (See the loop in §5.)

> Match commitment between the RPC you fetch the blockhash from and the one you
> send to. A lagging node hands you a blockhash a healthy node rejects as
> "not found." Use the **same RPC** for `getLatestBlockhash` and `sendTransaction`.

### Durable nonces (when 150 blocks isn't enough)

For txs that must stay valid for minutes/hours — **offline signing, multisig,
scheduled/treasury txs** — replace the recent blockhash with a **durable nonce**
stored in an on-chain nonce account. It never expires until advanced.

```ts
import {
  SystemProgram, NONCE_ACCOUNT_LENGTH, Transaction, LAMPORTS_PER_SOL,
} from "@solana/web3.js";

// One-time: create + initialize the nonce account (rent-exempt, ~0.0015 SOL)
const create = new Transaction().add(
  SystemProgram.createAccount({
    fromPubkey: authority.publicKey,
    newAccountPubkey: nonceKp.publicKey,
    lamports: await connection.getMinimumBalanceForRentExemption(NONCE_ACCOUNT_LENGTH),
    space: NONCE_ACCOUNT_LENGTH,
    programId: SystemProgram.programId,
  }),
  SystemProgram.nonceInitialize({
    noncePubkey: nonceKp.publicKey,
    authorizedPubkey: authority.publicKey,
  }),
);
// sign with both authority and nonceKp, send once.

// Each use: nonceAdvance MUST be the first instruction; use the stored nonce
const info = await connection.getNonce(nonceKp.publicKey);
const tx = new Transaction();
tx.add(SystemProgram.nonceAdvance({
  noncePubkey: nonceKp.publicKey,
  authorizedPubkey: authority.publicKey,
}));
tx.add(/* ...your instructions... */);
tx.recentBlockhash = info.nonce;   // the durable nonce, not a blockhash
tx.feePayer = authority.publicKey;
```

CLI: `solana create-nonce-account`, `solana nonce-account <ADDR>`,
`solana new-nonce <ADDR>`.

---

## 5. Send + confirm + retry

`sendTransaction`/`sendRawTransaction` returns a signature immediately — that is
**not** confirmation. You must poll and rebroadcast.

**Knobs:**

- `maxRetries` — caps the RPC node's own rebroadcast attempts. Set **`0`** when
  you run your own loop (below) so the two don't fight; otherwise leave default
  and the node retries until confirm-or-expire.
- `skipPreflight` — preflight (`false`, default) re-simulates + checks signatures
  and blockhash recency before broadcast, catching bugs early. Set **`true`**
  only when (a) you already simulated, and (b) you're racing congestion and want
  to skip the round-trip; the trade-off is you lose that safety net and burn the
  attempt on errors preflight would have caught.

**Idempotency:** a tx with the same blockhash + same signers always produces the
**same signature**. Rebroadcasting it is safe — at most one copy ever lands. So
the loop just re-sends the identical signed bytes.

```ts
import { Connection, VersionedTransaction } from "@solana/web3.js";

async function sendReliable(
  connection: Connection,
  signed: VersionedTransaction,
  lastValidBlockHeight: number,
): Promise<string> {
  const raw = signed.serialize();
  const sig = await connection.sendRawTransaction(raw, {
    skipPreflight: true, // already simulated in §2; racing congestion
    maxRetries: 0,       // we drive rebroadcast ourselves
  });

  while (true) {
    const { value } = await connection.getSignatureStatuses([sig]);
    const st = value[0];
    if (st?.confirmationStatus === "confirmed" ||
        st?.confirmationStatus === "finalized") {
      if (st.err) throw new Error(`Tx failed on-chain: ${JSON.stringify(st.err)}`);
      return sig; // landed
    }

    const height = await connection.getBlockHeight("confirmed");
    if (height > lastValidBlockHeight) {
      throw new Error("Blockhash expired — rebuild with a fresh blockhash.");
    }

    await connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 });
    await new Promise((r) => setTimeout(r, 2000)); // ~every 2s, like RPC nodes do
  }
}
```

### @solana/kit equivalent

Kit ships the loop for you. `sendAndConfirmTransactionFactory` uses the blockhash
lifetime to stop automatically when `lastValidBlockHeight` is exceeded.

```ts
import {
  sendAndConfirmTransactionFactory, createSolanaRpc,
  createSolanaRpcSubscriptions,
} from "@solana/kit";

const sendAndConfirm = sendAndConfirmTransactionFactory({
  rpc: createSolanaRpc(HTTP_URL),
  rpcSubscriptions: createSolanaRpcSubscriptions(WS_URL),
});
await sendAndConfirm(signedTx, { commitment: "confirmed", skipPreflight: true });
// the tx message must carry a blockhash lifetime (lastValidBlockHeight) set
// via setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, msg).
```

---

## 6. Jito bundles / tips (optional, high-contention & MEV)

For atomic multi-tx ordering or MEV-sensitive sends (sniping, liquidations,
arbitrage), submit a **bundle** to Jito instead of (or alongside) a priority
fee. A bundle is an ordered, all-or-nothing set of up to 5 txs.

- Include a **tip**: a SOL transfer to one of Jito's **8 hardcoded tip
  accounts**, in the **last transaction** of the bundle. Minimum **1,000
  lamports**.
- For bundles, the **tip** (not the priority fee) is what wins the auction. Size
  it dynamically from `https://bundles.jito.wtf/api/v1/bundles/tip_floor` rather
  than hardcoding — competitive tips drift block-to-block and spike during
  launches.
- Submit via `sendBundle` on a Jito Block Engine endpoint. Bundles are atomic:
  if any tx fails, none land (and you don't pay the tip).

Skip Jito for ordinary sends — a well-sized priority fee + retry loop is simpler
and cheaper.

---

## 7. Recommended "reliable send" recipe

Combines every step above (web3.js v1). Sequence:
**fresh blockhash → simulate → size CU limit → estimate CU price → build →
sign → send+confirm loop → rebuild on expiry.**

```ts
import {
  ComputeBudgetProgram, Connection, TransactionInstruction,
  TransactionMessage, VersionedTransaction, Keypair, PublicKey,
} from "@solana/web3.js";

async function landTx(
  connection: Connection,
  payer: Keypair,
  appIxs: TransactionInstruction[],
  writableHotAccounts: PublicKey[] = [],
): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    // 1) fresh blockhash + expiry, single RPC, matched commitment
    const { blockhash, lastValidBlockHeight } =
      (await connection.getLatestBlockhash("confirmed"));

    // 2) probe sim (no budget ixs) to learn CU usage
    const probeMsg = new TransactionMessage({
      payerKey: payer.publicKey, recentBlockhash: blockhash,
      instructions: appIxs,
    }).compileToV0Message();
    const probe = new VersionedTransaction(probeMsg);
    const sim = await connection.simulateTransaction(probe, { sigVerify: false });
    if (sim.value.err) {
      throw new Error(`Simulation failed: ${JSON.stringify(sim.value.err)} ` +
        `logs:\n${sim.value.logs?.join("\n")}`); // a real bug → diagnose-errors.md
    }
    const cuLimit = Math.ceil((sim.value.unitsConsumed ?? 200_000) * 1.15);

    // 3) priority fee from recent fees on the accounts we touch
    const samples = await connection.getRecentPrioritizationFees({
      lockedWritableAccounts: writableHotAccounts,
    });
    const sorted = samples.map((s) => s.prioritizationFee).sort((a, b) => a - b);
    const cuPrice = Math.max(sorted[Math.floor(sorted.length * 0.75)] || 0, 1);

    // 4) build final tx: budget ixs first
    const msg = new TransactionMessage({
      payerKey: payer.publicKey, recentBlockhash: blockhash,
      instructions: [
        ComputeBudgetProgram.setComputeUnitLimit({ units: cuLimit }),
        ComputeBudgetProgram.setComputeUnitPrice({ microLamports: cuPrice }),
        ...appIxs,
      ],
    }).compileToV0Message();
    const tx = new VersionedTransaction(msg);
    tx.sign([payer]);

    // 5) send + confirm + rebroadcast until landed or blockhash dies
    try {
      return await sendReliable(connection, tx, lastValidBlockHeight);
    } catch (e) {
      if (String(e).includes("expired")) continue; // rebuild w/ fresh blockhash
      throw e;
    }
  }
  throw new Error("Failed to land after retries with fresh blockhashes.");
}
```

**Checklist before you ship a sender:**

- [ ] Explicit `setComputeUnitLimit` from simulation + ~15% margin (never default).
- [ ] `setComputeUnitPrice` from a percentile of recent fees (not the max).
- [ ] Fresh `getLatestBlockhash` + `lastValidBlockHeight`; same RPC for fetch & send.
- [ ] Confirm via height/`getSignatureStatuses`; rebroadcast ~every 2s.
- [ ] Rebuild on blockhash expiry; treat resends as idempotent.
- [ ] Durable nonce if the tx must outlive 150 blocks.
- [ ] Jito tip only for atomic ordering / MEV-sensitive sends.

→ Still failing? It's probably a real on-chain error, not a landing issue:
`diagnose-errors.md`. Validate the whole tx first with `preflight-checklist.md`.
