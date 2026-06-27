# Solana Smart Transactions Skill

A production-grade, highly reliable agent skill for building and executing advanced transaction infrastructure on Solana. This skill equips AI coding agents (and human developers) with the specialized patterns, rules, and agents required to navigate Solana's complex transaction execution environment—focusing on **Jito Bundles**, **Yellowstone gRPC streaming**, **Real-time Lifecycle Tracking**, and **AI-Powered Recovery**.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Solana AI Kit](https://img.shields.io/badge/Solana-AI%20Kit-blueviolet)](https://github.com/solanabr/solana-ai-kit)

---

## The Problem: Solana's Transaction Landmines

Building reliable transaction pipelines on Solana is notoriously difficult. Developers and searchers constantly run into:

1. **Blockhash Expiry**: Transactions must land within 150 slots (~60 seconds) of their blockhash. Default RPC commitments (finalized/confirmed) consume 15–20% of this window before the transaction even leaves the client.
2. **Skipped Leaders & Packet Drops**: Solana validators frequently skip slots or drop packets during periods of high network congestion.
3. **MEV Frontrunning & Outbids**: Standard transactions get sandwiched or frontrun. Standard priority fees often fail to guarantee inclusion during hot state locks.
4. **Opaque Failures**: When a transaction fails, RPC nodes return generic errors (e.g., "Blockhash not found" or "Simulation failure"), leaving searchers in the dark about whether to retry, adjust fees, or abandon the transaction.

---

## The Solution: `smart-transactions-skill`

This repository packages the battle-tested architecture of the **Smart Transaction Stack** into a plug-and-play agent skill. It teaches coding agents how to build, monitor, and recover transactions on Solana Mainnet with 99.9% reliability.

### Key Capabilities

*   **Jito Bundle Submission**: Dynamic tipping based on real-time percentile feeds (p50/p75/p95), multi-transaction bundling, and multi-validator tip distribution.
*   **Yellowstone gRPC Integration**: High-frequency slot and leader streaming to submit bundles precisely at the beginning of Jito-enabled leader windows.
*   **WebSocket-First Tracking**: Live transaction lifecycle tracking from `processed` to `confirmed` to `finalized` using `signatureSubscribe`, avoiding RPC rate limits.
*   **AI-Powered Failure Recovery**: Closed-loop diagnostic pipeline that serializes failure context (slot deltas, tip floors, error logs) to an LLM to decide whether to bump fees, refresh blockhashes, or cancel.
*   **Real-Time Monitoring**: Axum-based WebSocket server streaming slot progress and transaction lifecycle changes directly to a rich dark-theme web dashboard.

---

## Repository Structure

```
smart-transactions-skill/
├── README.md                     # This file
├── LICENSE                       # MIT License
├── install.sh                    # Installation script (curl-pipe-bash)
├── CLAUDE.md                     # Developer instructions & commands
├── skill/
│   ├── SKILL.md                  # Main entry point and routing hub
│   ├── jito-bundles.md           # Jito bundle construction and dynamic tipping
│   ├── yellowstone-grpc.md       # Yellowstone gRPC slot and leader streaming
│   ├── transaction-lifecycle.md  # Commitment tracking and blockhash expiry
│   ├── ai-recovery.md            # LLM prompt design and recovery flows
│   ├── smart-tx-patterns.md      # Blockhash selection, compute limits, priority fees
│   └── dashboard.md              # Axum WebSocket server and monitoring dashboard
├── agents/
│   ├── tx-engineer.md            # Agent prompt for building transaction infra
│   └── tx-debugger.md            # Agent prompt for diagnosing transaction failures
├── commands/
│   ├── build-smart-tx.md         # Workflow for scaffolding a smart tx stack
│   └── debug-tx.md               # Workflow for diagnosing a failed transaction
└── rules/
    └── rust-solana-tx.md         # Rust-specific coding rules for Solana
```

---

## Installation

You can install this skill globally in your Claude Code environment or locally in a specific project workspace.

### Global Installation

To install the skill globally so that it is available across all your Claude sessions:

```bash
curl -fsSL https://raw.githubusercontent.com/your-username/smart-transactions-skill/main/install.sh | bash
```

*Alternatively, clone the repository and run the installer locally:*

```bash
git clone https://github.com/your-username/smart-transactions-skill.git
cd smart-transactions-skill
./install.sh
```

### Local Project Installation

To install the skill inside a specific project workspace (adds the skill to your project's `.agents/` directory):

```bash
cd /path/to/your/solana-project
curl -fsSL https://raw.githubusercontent.com/your-username/smart-transactions-skill/main/install.sh | bash -s -- --project
```

---

## Architecture Diagram

The diagram below outlines how the components of this skill interact to build a high-performance transaction pipeline:

```
                      ┌──────────────────────┐
                      │ Yellowstone gRPC     │
                      │ (Real-time slots)    │
                      └──────────┬───────────┘
                                 │ (Stream)
                                 ▼
┌──────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐
│  User / Client   │  │   AppState (Rust)    │  │   Jito Block Engine  │
│  Transaction     │─&gt;│                      │─&gt;│                      │
│                  │  │ • Current slot/leader│  │ • Bundle execution   │
└──────────────────┘  │ • Dynamic tip floors │  │ • Tip account split  │
                      └──────────┬───────────┘  └──────────┬───────────┘
                                 │                         │
                                 │ (Updates)               │ (Signatures)
                                 ▼                         ▼
                      ┌──────────────────────┐  ┌──────────────────────┐
                      │   Axum WebSocket     │  │   TxTracker (WS)     │
                      │   &amp; REST Server      │  │                      │
                      └──────────┬───────────┘  └──────────┬───────────┘
                                 │                         │
                                 ▼ (Real-time stream)      │ (If failed)
                      ┌──────────────────────┐             ▼
                      │ Monitoring Dashboard │  ┌──────────────────────┐
                      │ (Dark Theme UI)      │  │   AI Recovery Agent  │
                      └──────────────────────┘  │                      │
                                                │ • LLM Diagnosis      │
                                                │ • Resubmission loop  │
                                                └──────────────────────┘
```

---

## Component Details

### 1. The Skill Files (`skill/`)
*   **`SKILL.md`**: The routing hub. When the agent activates the skill, it reads this file first to find the exact sub-skill file to load for the user's task.
*   **`jito-bundles.md`**: Teaches how to construct multi-transaction bundles, append the Jito tip transfer instruction to a randomized tip account, fetch dynamic tip percentiles from Jito's HTTP API, and submit bundles via JSON-RPC.
*   **`yellowstone-grpc.md`**: Details Yellowstone gRPC slot and leader tracking, handling connection backpressure, and automatic reconnection with exponential backoff.
*   **`transaction-lifecycle.md`**: Establishes live commitment tracking using Solana's PubSub WebSocket `signatureSubscribe` and how to implement a backup block height poll to detect blockhash expiry.
*   **`ai-recovery.md`**: Provides a detailed prompt layout and structured JSON schema for using LLMs (like Gemini) to diagnose transaction failures and recommend precise recovery actions.
*   **`smart-tx-patterns.md`**: Explains best practices for compute budgets, priority fees, and choosing when to use Jito bundles versus standard transactions.
*   **`dashboard.md`**: Details the Axum server setup and WebSocket broadcasting mechanism for a live transaction dashboard.

### 2. Specialized Agents (`agents/`)
*   **`tx-engineer.md`**: Prompt payload to spawn a specialized agent that excels at writing high-performance Solana Rust infrastructure.
*   **`tx-debugger.md`**: Prompt payload to spawn an agent focused entirely on parsing transaction logs, simulating calls, and diagnosing errors.

### 3. Workflow Commands (`commands/`)
*   **`build-smart-tx.md`**: A step-by-step recipe that allows the agent to scaffold a fully functional Rust + Axum + Jito + Yellowstone project from scratch.
*   **`debug-tx.md`**: A structured checklist for inspecting a transaction signature, determining its failure type, and proposing a recovery patch.

### 4. Coding Rules (`rules/`)
*   **`rust-solana-tx.md`**: Strict lint and design rules (e.g., locking behavior, avoiding panics, and blockhash commitment levels) to ensure the Rust code is robust and performant.

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
# smart-transactions-skill
