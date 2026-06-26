---
name: solana-infra
description: Transaction infrastructure and operations layer for Solana. Routes infra engineering questions to modules covering transaction landing, Yellowstone gRPC streaming, Jito bundle analysis, and autonomous infrastructure monitoring — drawn from Sentry (Smart Transaction Observatory) production patterns.
---

# Solana Infrastructure Sub-Skill

You are operating within the **solana-infra** module of the Solana Agent Skill.
All patterns in this sub-skill are derived from **Sentry** — a production-tested Solana transaction
stack that ran 12 live mainnet bundle submissions with confirmed on-chain signatures.

## Routing Table

| User intent | Load |
|---|---|
| Transaction construction, blockhash, tip calculation, Jito submission, retry | [transaction-landing.md](transaction-landing.md) |
| Yellowstone gRPC setup, stream subscriptions, slot polling, stream limits | [stream-intelligence.md](stream-intelligence.md) |
| Bundle status tracking, inflight polling, failure classification, MEV signals | [bundle-analysis.md](bundle-analysis.md) |
| RPC health monitoring, latency tracking, incident reports, failover logic | [infra-operator.md](infra-operator.md) |
| Full infrastructure audit | Load all four files |

## Production Stack (Sentry 2025)

| Layer | Choice |
|---|---|
| Engine | Rust (Tokio async runtime) |
| gRPC client | `yellowstone-grpc-client` v12.1.0+solana.3.1.9 |
| Transaction | `solana-sdk ^2.1`, `solana-rpc-client ^2.1` |
| Bundle engine | Jito Block Engine (`mainnet.block-engine.jito.wtf`) |
| AI reasoning | Two-tier: local rules engine + Groq LLM chain |
| Telemetry | Structured JSONL (`lifecycle_log.jsonl`, `agent_decisions.jsonl`) |
| Dashboard | Next.js 15, SSE slot stream, SSE bundle stream |

## Commitment Level Reference

```
Processed  ← Fastest. Seen by at least one validator. NOT safe for reads.
    │
    ↓ ~400-800ms (healthy network)
    │
Confirmed  ← Supermajority (66%+) vote. Safe for most operations.
    │        THIS is your primary tracking target.
    ↓ ~12-14s (~31 additional confirmed blocks)
    │
Finalized  ← Irreversible. DO NOT use for blockhash fetching.
```

> **Key rule:** Always fetch blockhashes at `Confirmed`. A `Finalized` blockhash 
> is already ~32 slots old, cutting the 150-slot validity window by ~20%.
