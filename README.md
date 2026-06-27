# Solana AI Kit — Skill Bounty submissions

Novel agent skills submitted to the Superteam Brasil **Solana AI Kit** bounty:
*Ship useful agent skills we can add to Solana AI Kit*.

## Submissions

| Skill | Author | What it does |
|---|---|---|
| [solana-tx-reliability-skill](skills/solana-tx-reliability-skill) | [@pconopca](https://github.com/pconopca) | Get any Solana transaction to **land** — confirmed, cheap, and un-sandwiched — even during congestion. Owns the client-side path from "I have instructions" to "it's confirmed": priority fees (Helius / native estimation), compute-unit right-sizing from simulation, v0 transactions + ALTs, the send → self-rebroadcast → confirm loop, Jito bundles/tips, sandwich/MEV-safe swaps, and failure diagnosis. Ships with two tested runnable helpers: `send-robust.ts` (the full golden path; verified on devnet) and `tx-doctor.ts` (diagnose any tx by signature; verified on mainnet). |
