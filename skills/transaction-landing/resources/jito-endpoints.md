# Jito Block Engine Endpoints & API

Pick the region geographically closest to where your code runs to minimize latency. The global `mainnet` endpoint also works.

## Bundle REST endpoints

Base URL pattern: `https://<region>.mainnet.block-engine.jito.wtf`

| Region | Host |
|---|---|
| Global | `https://mainnet.block-engine.jito.wtf` |
| Amsterdam | `https://amsterdam.mainnet.block-engine.jito.wtf` |
| Dublin | `https://dublin.mainnet.block-engine.jito.wtf` |
| Frankfurt | `https://frankfurt.mainnet.block-engine.jito.wtf` |
| London | `https://london.mainnet.block-engine.jito.wtf` |
| New York | `https://ny.mainnet.block-engine.jito.wtf` |
| Salt Lake City | `https://slc.mainnet.block-engine.jito.wtf` |
| Singapore | `https://singapore.mainnet.block-engine.jito.wtf` |
| Tokyo | `https://tokyo.mainnet.block-engine.jito.wtf` |

Testnet regions: `dallas.testnet...`, `ny.testnet...`

## JSON-RPC methods (POST to `<host>/api/v1/bundles`)

| Method | Purpose |
|---|---|
| `sendBundle` | Submit up to 5 base64-encoded transactions; returns a bundle ID. Tip goes in the last tx. |
| `getInflightBundleStatuses` | Poll a bundle's live status (`Pending` / `Landed` / `Failed` / `Invalid`) within a 5-minute window. |
| `getBundleStatuses` | Get landed bundle details (slot, confirmation, tx signatures). |
| `getTipAccounts` | Fetch the current list of tip accounts. |

## Tip data (REST)

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/bundles/tip_floor` | Recent tip percentiles (25th/50th/75th/95th/99th, in SOL). Use 50th–75th for a competitive tip. |
| `wss .../api/v1/bundles/tip_stream` | WebSocket stream of real-time tip percentiles. |

## Key facts

- **Max 5 transactions** per bundle; they execute **sequentially and atomically** (all-or-nothing).
- **Encoding:** base64 is recommended; base58 is deprecated and slow.
- **Minimum tip:** 1,000 lamports — but during congestion the real floor (from `tip_floor`) is much higher.
- **Ordering:** only the tip affects auction ordering inside a bundle. A priority fee does not.
- **Tip account constraint:** never reference the tip account through an Address Lookup Table.
- **Rate limit:** default 1 request/sec per IP per region (unauthenticated). Request an increase or use an authenticated UUID for more.

## Compute Budget program (reference)

| Instruction | Effect |
|---|---|
| `ComputeBudgetProgram.setComputeUnitLimit({ units })` | Max CU for the tx. Default 200k/instruction, hard cap 1,400,000/tx. |
| `ComputeBudgetProgram.setComputeUnitPrice({ microLamports })` | Priority fee in micro-lamports per CU. |

Priority fee (lamports) = `computeUnitLimit × microLamports / 1_000_000`.
Base fee is 5,000 lamports per signature, separate from the priority fee.
