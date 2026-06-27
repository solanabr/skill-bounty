---
name: smart-transactions
description: >
  Smart Solana transaction infrastructure: Jito bundle construction and submission,
  Yellowstone gRPC slot streaming, transaction lifecycle tracking, AI-powered failure
  recovery, dynamic tip calculation, and real-time monitoring dashboards. Use when
  building high-reliability transaction systems, MEV bundles, or anything involving
  Jito tips, slot/leader tracking, blockhash management, or transaction failure
  diagnosis on Solana.
---

# Smart Transactions Skill

Production-grade patterns for reliable Solana transaction infrastructure — Jito bundles, gRPC streaming, lifecycle tracking, and AI-driven recovery.

## When to activate

Trigger this skill when the user mentions or needs help with:

- **Jito bundles** — building, tipping, submitting, or debugging Jito bundles
- **Transaction reliability** — blockhash expiry, priority fees, compute budgets
- **Yellowstone gRPC** — slot streaming, leader schedule, Geyser subscriptions
- **Transaction lifecycle** — commitment levels, processed/confirmed/finalized tracking
- **AI recovery** — automated failure diagnosis and transaction resubmission
- **Tip optimization** — dynamic tip calculation, tip floor percentiles
- **MEV / searcher infra** — bundle atomicity, leader slot windows
- **Real-time dashboards** — WebSocket monitoring, slot visualization

## Skill files

Load **only** the file matching the user's current task:

| Topic | File | Load when... |
|-------|------|-------------|
| Jito Bundles | [jito-bundles.md](jito-bundles.md) | Building/submitting Jito bundles, tip accounts, `sendBundle` RPC |
| Yellowstone gRPC | [yellowstone-grpc.md](yellowstone-grpc.md) | Slot streaming, leader schedule, Geyser connections |
| Transaction Lifecycle | [transaction-lifecycle.md](transaction-lifecycle.md) | Commitment tracking, `signatureSubscribe`, expiry detection |
| AI Recovery | [ai-recovery.md](ai-recovery.md) | Automated failure diagnosis, structured LLM prompts for recovery |
| Smart Tx Patterns | [smart-tx-patterns.md](smart-tx-patterns.md) | Blockhash management, compute budgets, priority fees, when to bundle |
| Dashboard | [dashboard.md](dashboard.md) | Real-time WebSocket monitoring, Axum server, slot visualization |

## Architecture overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Smart Transaction Stack                          │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │ Yellowstone  │  │  Jito Block  │  │  Transaction Lifecycle   │  │
│  │ gRPC Stream  │→ │  Engine      │→ │  Tracker                 │  │
│  │              │  │              │  │                          │  │
│  │ • Slot subs  │  │ • Build tx   │  │ • WS signatureSubscribe  │  │
│  │ • Leader     │  │ • Add tip    │  │ • Commitment progression │  │
│  │   schedule   │  │ • sendBundle │  │ • Expiry detection       │  │
│  └──────────────┘  └──────────────┘  └──────────┬───────────────┘  │
│                                                  │                  │
│                                        ┌─────────▼───────────┐     │
│                                        │   AI Recovery Agent  │     │
│                                        │                      │     │
│                                        │ • Diagnose failure   │     │
│                                        │ • Adjust tip/hash    │     │
│                                        │ • Resubmit bundle    │     │
│                                        └──────────────────────┘     │
└─────────────────────────────────────────────────────────────────────┘
```

## Key principles

1. **Always use `processed` commitment for blockhash** — `finalized` wastes ~13s of the 60s validity window
2. **Bundles are atomic and NOT forwarded** — if the Jito leader skips, the bundle is dropped entirely
3. **Dynamic tips** — query tip floor percentiles, use p75 as base, scale with retry count
4. **WebSocket-first tracking** — use `signatureSubscribe` for processed/confirmed, poll only as backstop
5. **Leader slot windows** — submit in the first half (slots 0–1) of a leader's 4-slot rotation

## Dependencies (Rust)

```toml
# Cargo.toml — key dependencies for a smart transaction stack
[dependencies]
solana-sdk = "2"
solana-rpc-client-api = "2"
solana-pubsub-client = "2"
yellowstone-grpc-client = "6"
yellowstone-grpc-proto = "6"
reqwest = { version = "0.12", features = ["json"] }
tokio = { version = "1", features = ["full"] }
axum = { version = "0.8", features = ["ws"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
bs58 = "0.5"
bincode = "1"
tracing = "0.1"
chrono = { version = "0.4", features = ["serde"] }
futures-util = "0.3"
rand = "0.8"
```
