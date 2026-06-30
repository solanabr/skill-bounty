# Jito Bundles: Atomic & MEV-Protected Landing

Use Jito when **native priority fees aren't enough** or when you need guarantees they can't give:

- **Atomicity** — up to 5 transactions execute sequentially and all-or-nothing. Ideal for multi-leg arbitrage, liquidations, "swap then settle."
- **Front-run / sandwich resistance** — bundles bypass the public mempool.
- **Contention bypass** — on a hot account whose fee market has moved into the auction, a tip lands when a native fee won't.
- **Revert protection** — a single tx sent `bundleOnly` is dropped if it would fail, so you don't pay for a landed-but-reverted tx.

Don't reach for Jito for ordinary transactions — a well-budgeted native tx is simpler and cheaper. ([fundamentals.md](fundamentals.md))

## How it works

You send 1–5 **signed** transactions to a Jito Block Engine. The engine simulates and scores bundles against each other and forwards the highest-paying ones to the Jito-Solana validator for the next leader slot. The bundle is **atomic** (all land or none) and **expires fast** (~2 slots, ~hundreds of ms), so latency and tip sizing matter.

## Endpoints (verify region list against docs.jito.wtf)

Base, regional for latency: `https://<region>.mainnet.block-engine.jito.wtf`
(global default: `https://mainnet.block-engine.jito.wtf`). Pick the region closest to you.

| Call | Method | Path |
|------|--------|------|
| Submit a bundle | `sendBundle` | `POST /api/v1/bundles` |
| Jito-protected single tx | `sendTransaction` | `POST /api/v1/transactions` (add `?bundleOnly=true` for revert protection) |
| List tip accounts | `getTipAccounts` | `POST /api/v1/bundles` base |
| Bundle status | `getBundleStatuses` / `getInflightBundleStatuses` | base API path |
| Tip floor (HTTP GET) | — | `https://bundles.jito.wtf/api/v1/bundles/tip_floor` |

## The tip

A Jito tip is a plain **SOL transfer to one of Jito's tip accounts**, included as an instruction in your bundle.

Rules that bite people:

- **Minimum 1,000 lamports**, but the minimum almost never lands during contention — size from the tip floor.
- **Place the tip in the LAST transaction of the bundle** (order `[main, …, tip]`), ideally as the last instruction. Leading with a standalone tip invites "uncle bandit" theft.
- **Do not reference tip accounts via an Address Lookup Table.** Tip accounts must appear directly.
- Pick a tip account **at random** from `getTipAccounts` to spread load.
- When you use `sendBundle`, only the Jito **tip** matters for auction priority — the native priority fee does not compete inside the bundle (though you still want a CU limit so the tx doesn't fail).

## Tip sizing from the floor

```ts
async function getTipLamports(multiplier = 1.5, floorLamports = 10_000): Promise<number> {
  const res = await fetch("https://bundles.jito.wtf/api/v1/bundles/tip_floor");
  const [row] = await res.json();
  // Fields include landed_tips_25th/50th/75th/95th_percentile (in SOL).
  const p50Sol = row.landed_tips_50th_percentile ?? 0;
  const p50Lamports = Math.ceil(p50Sol * 1_000_000_000);
  return Math.max(floorLamports, Math.ceil(p50Lamports * multiplier));
}
```

Bid above the recent landed median for competitive flows; keep a hard ceiling, same discipline as native fees.

## Building & sending a bundle (Kit + raw JSON-RPC)

```ts
import {
  appendTransactionMessageInstructions,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  address,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";

const JITO = "https://mainnet.block-engine.jito.wtf";

// 1) Fetch tip accounts, pick one at random.
const tipAccounts: string[] = await fetch(`${JITO}/api/v1/bundles`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTipAccounts", params: [] }),
}).then((r) => r.json()).then((j) => j.result);
const tipAccount = address(tipAccounts[Math.floor(Math.random() * tipAccounts.length)]);

// 2) Build the main tx (your logic) and the tip tx. Use ONE fresh blockhash for both.
const { value: bh } = await rpc.getLatestBlockhash().send();
const tipLamports = BigInt(await getTipLamports());

const tipTx = await signTransactionMessageWithSigners(
  pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions(
      [getTransferSolInstruction({ source: feePayer, destination: tipAccount, amount: tipLamports })],
      m,
    ),
  ),
);

// 3) Order: [main, tip]. Encode each as base64 wire bytes.
const encoded = [mainTx, tipTx].map(getBase64EncodedWireTransaction);

// 4) Submit.
const bundleId: string = await fetch(`${JITO}/api/v1/bundles`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "sendBundle",
    params: [encoded, { encoding: "base64" }],
  }),
}).then((r) => r.json()).then((j) => j.result);
```

## Confirming a bundle

Poll `getInflightBundleStatuses` (fast, in-flight view), then `getBundleStatuses` (lands with the signatures). Because bundles expire in ~2 slots, confirm or give up quickly, then fall back to a fresh attempt.

```ts
async function getInflight(bundleId: string) {
  return fetch(`${JITO}/api/v1/getInflightBundleStatuses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getInflightBundleStatuses", params: [[bundleId]] }),
  }).then((r) => r.json());
}
```

A successful bundle's transactions confirm like any other — verify the signatures landed at your target commitment.

## Revert protection without a full bundle

For a single transaction you simply don't want landing-if-it-reverts, send it to `POST /api/v1/transactions?bundleOnly=true`. It's treated as a one-tx bundle: dropped on-chain if it would fail, so you don't pay for a reverted landing. Still include a tip.

## Common Mistakes

- **Tip too low** (using the 1,000-lamport minimum during contention) → bundle never wins the auction.
- **Tip in the first tx / standalone** → uncle-bandit exposure. Put it last.
- **Tip account inside an ALT** → rejected.
- **Different blockhashes across bundle txs** → build all bundle txs against one fresh blockhash.
- **Treating bundles as durable** → they expire in ~2 slots; have a fast fallback.
- **Relying on native priority fee inside a bundle** → only the Jito tip drives auction priority.
