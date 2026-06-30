# Solana Agent Skills — submission

Two production-grade, novel Solana skills for the bounty. Each follows the standard
skill layout (`SKILL.md` + runnable, typechecked examples + resources + docs) and ships
both classic `@solana/web3.js` (v1) and `@solana/kit` (web3.js v2) examples.

| Skill | What it does |
| --- | --- |
| [`transaction-landing`](./transaction-landing) | Land Solana transactions reliably under congestion: compute-unit limits, dynamic priority fees (native RPC + Helius), atomic Jito bundles with tips, and a blockhash-aware smart-send/retry loop. |
| [`token-2022`](./token-2022) | Build & manage SPL Token-2022 (Token Extensions): transfer fees, on-chain metadata, transfer hooks, confidential transfers, permanent delegate, non-transferable, and more — with correct account sizing and extension init order. |

Both topics are foundational (every Solana app hits transaction landing; Token-2022 is the
current token standard) and neither is widely covered by existing skill sets.

## Running the examples

```bash
cd skills/<skill>
npm install
npm run typecheck   # passes under strict TypeScript
```

Examples that touch the network read the RPC endpoint and any keypair from environment
variables — no secrets are committed.
