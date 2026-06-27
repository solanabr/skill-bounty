# Scaffold Smart Transaction Stack

This command scaffolds a complete, production-grade **Smart Transaction Stack** in Rust. The stack includes Yellowstone gRPC slot streaming, Jito bundle building/submission, real-time lifecycle tracking, AI-powered recovery, and an Axum WebSocket dashboard.

## When to use

Use this command when the user says:
- "scaffold a smart transaction project"
- "build a new Jito bundle stack"
- "create a Solana transaction monitoring server"
- "setup a Rust backend for Jito and Yellowstone"

---

## Workspace Structure

The generated project has the following structure:

```
my-smart-tx-project/
├── Cargo.toml
├── src/
│   ├── main.rs          # Entry point & task orchestration
│   ├── state.rs         # Shared thread-safe state
│   ├── jito_client.rs   # Jito bundle construction & dynamic tipping
│   ├── grpc_client.rs   # Yellowstone gRPC slot & leader streaming
│   ├── tracker.rs       # Transaction lifecycle commitment tracking
│   ├── agent.rs         # AI-powered failure recovery logic
│   └── api.rs           # Axum WebSocket and REST endpoints
└── public/
    └── index.html       # Real-time dashboard UI
```

---

## Step-by-Step Implementation

### Step 1: Initialize Project & Cargo.toml

Create a new cargo project:
```bash
cargo init my-smart-tx-project
cd my-smart-tx-project
```

Write the `Cargo.toml`:

```toml
[package]
name = "my-smart-tx-project"
version = "0.1.0"
edition = "2021"

[dependencies]
solana-sdk = "2"
solana-rpc-client-api = "2"
solana-pubsub-client = "2"
yellowstone-grpc-client = "6"
yellowstone-grpc-proto = "6"
reqwest = { version = "0.12", features = ["json"] }
tokio = { version = "1", features = ["full"] }
axum = { version = "0.8", features = ["ws"] }
tower-http = { version = "0.6", features = ["fs"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
bs58 = "0.5"
bincode = "1"
tracing = "0.1"
tracing-subscriber = "0.3"
chrono = { version = "0.4", features = ["serde"] }
futures-util = "0.3"
rand = "0.8"
```

### Step 2: Write Core Modules

The agent should generate high-fidelity, complete implementations for each module based on the skills:

1. **`src/state.rs`**: Define the shared `AppState` containing current slot, leader, tip floor metrics, active transaction statuses, and recent AI recovery decisions. Protect with `Arc<RwLock<AppStateInner>>`.
2. **`src/jito_client.rs`**: Add `JitoClient` which fetches dynamic tips from the Jito Tip API, builds bundles (including the user's transaction + a tip transfer instruction to a random Jito tip account), and posts the bundle via JSON-RPC.
3. **`src/grpc_client.rs`**: Set up the Yellowstone gRPC stream. Subscribe to slots, update the current slot in state, track leader rotations, and handle disconnections with exponential backoff.
4. **`src/tracker.rs`**: Implement `TxTracker` using Solana PubSub's `signatureSubscribe`. Track commitment changes (processed, confirmed, finalized) and log latencies. Use a block height check as a fallback for blockhash expiry.
5. **`src/agent.rs`**: Implement `RecoveryAgent` which checks transaction failures (like expired blockhashes or dropped bundles), sends diagnostic context (slot delta, retry count, tip floor) to Gemini/LLM, and executes the recommended action.
6. **`src/api.rs`**: Build the Axum router. Expose REST endpoints to submit transactions, and a `/ws` WebSocket endpoint to stream real-time slot and transaction updates to the dashboard.
7. **`src/main.rs`**: Configure logging with `tracing-subscriber`, initialize the shared state, spawn all background client tasks (gRPC stream, WebSocket tracker, API server), and handle graceful shutdown.

### Step 3: Write Dashboard UI

Create `public/index.html` with a premium, dark-themed dashboard. Use standard HTML/JS with WebSockets to connect to the backend and show:
- Real-time slot progression and leader schedule.
- Dynamic Jito tip floor charts (p50/p75/p95).
- Live transaction list with commitment status color-coded indicators.
- AI recovery log showing diagnosed failures and actions taken.

---

## Verification checklist

After scaffolding the project, guide the user to verify it:

1. **Build check**: Run `cargo build` to verify all dependencies and modules compile cleanly.
2. **Environment config**: Ensure `.env` is populated:
   ```env
   RPC_URL=https://api.mainnet-beta.solana.com
   WS_URL=wss://api.mainnet-beta.solana.com/
   GRPC_URL=https://your-yellowstone-grpc-endpoint
   GRPC_X_TOKEN=your-grpc-access-token
   JITO_BLOCK_ENGINE_URL=https://mainnet.block-engine.jito.wtf
   GEMINI_API_KEY=your-gemini-api-key
   ```
3. **Dry Run**: Run the server with `cargo run` and open `http://localhost:3000` to verify the dashboard connects and begins receiving mock or live slots.
