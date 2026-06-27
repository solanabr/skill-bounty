# Yellowstone gRPC Slot Streaming

## Overview

Yellowstone gRPC (Geyser plugin) provides real-time streaming of Solana cluster events — slots, blocks, transactions, and account changes — with lower latency than WebSocket or polling-based approaches. For smart transactions, the primary use is **slot streaming** with **leader schedule enrichment**.

## Dependencies

```toml
[dependencies]
yellowstone-grpc-client = "6"
yellowstone-grpc-proto = "6"
futures-util = "0.3"
tokio = { version = "1", features = ["full"] }
```

## Connection setup with auto-reconnect

gRPC connections to Yellowstone can drop due to network issues, provider maintenance, or token expiry. Always implement exponential backoff reconnection:

```rust
use yellowstone_grpc_client::GeyserGrpcClient;
use yellowstone_grpc_proto::prelude::{
    SubscribeRequest, SubscribeRequestFilterSlots,
    subscribe_update::UpdateOneof,
};
use futures_util::StreamExt;
use std::collections::HashMap;

async fn live_slot_stream(state: AppState, url: String, token: Option<String>) {
    let token_opt = token.filter(|t| !t.is_empty());

    // Exponential backoff: 1s → 2s → 4s → ... → 30s max
    let mut reconnect_delay = Duration::from_secs(1);
    let max_delay = Duration::from_secs(30);

    loop {
        // Build the client with optional auth token
        let client_result = GeyserGrpcClient::build_from_shared(url.clone())
            .and_then(|builder| builder.x_token(token_opt.clone()))
            .map(|builder| builder.connect_timeout(Duration::from_secs(10)));

        let mut client = match client_result {
            Ok(builder) => match builder.connect().await {
                Ok(c) => {
                    reconnect_delay = Duration::from_secs(1); // reset on success
                    state.update_grpc_connection(true);
                    c
                }
                Err(e) => {
                    state.update_grpc_connection(false);
                    tokio::time::sleep(reconnect_delay).await;
                    reconnect_delay = (reconnect_delay * 2).min(max_delay);
                    continue;
                }
            },
            Err(e) => {
                tokio::time::sleep(reconnect_delay).await;
                reconnect_delay = (reconnect_delay * 2).min(max_delay);
                continue;
            }
        };

        // Build slot subscription
        let mut slots_filter = HashMap::new();
        slots_filter.insert("slot_sub".to_string(), SubscribeRequestFilterSlots {
            filter_by_commitment: None,
        });

        let request = SubscribeRequest {
            slots: slots_filter,
            accounts: HashMap::new(),
            transactions: HashMap::new(),
            transactions_status: HashMap::new(),
            blocks: HashMap::new(),
            blocks_meta: HashMap::new(),
            entry: HashMap::new(),
            commitment: None,
            accounts_data_slice: vec![],
            ping: None,
        };

        // subscribe_with_request returns (Sink, Stream)
        let (_sink, mut stream) = match client.subscribe_with_request(Some(request)).await {
            Ok(pair) => pair,
            Err(e) => {
                state.update_grpc_connection(false);
                tokio::time::sleep(reconnect_delay).await;
                reconnect_delay = (reconnect_delay * 2).min(max_delay);
                continue;
            }
        };

        // Process slot updates
        while let Some(msg) = stream.next().await {
            match msg {
                Ok(update) => {
                    if let Some(UpdateOneof::Slot(slot_update)) = update.update_oneof {
                        let slot = slot_update.slot;
                        state.add_slot(SlotInfo {
                            slot,
                            leader: lookup_leader(slot).await,
                            timestamp: Utc::now(),
                            is_submitted_window: slot % 4 < 2,
                        });
                    }
                }
                Err(_) => {
                    state.update_grpc_connection(false);
                    break; // triggers reconnect
                }
            }
        }

        tokio::time::sleep(reconnect_delay).await;
        reconnect_delay = (reconnect_delay * 2).min(max_delay);
    }
}
```

## Leader schedule enrichment

Each Solana validator leads 4 consecutive slots. Knowing the upcoming leader schedule lets you:
1. **Identify Jito leader windows** for optimal bundle submission
2. **Detect leader skips** when a validator misses their slot
3. **Annotate slot updates** with the producing validator

```rust
/// Periodically refresh the upcoming leader schedule via getSlotLeaders.
/// Cache 500 upcoming slots (~200 seconds) and refresh every 120 seconds.
async fn leader_schedule_task(state: AppState, rpc_url: String, leaders: LeaderMap) {
    let client = reqwest::Client::new();

    loop {
        let current_slot = state.get_grpc_stats().last_slot_received;
        if current_slot > 0 {
            let payload = serde_json::json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "getSlotLeaders",
                "params": [current_slot, 500]
            });

            if let Ok(body) = client.post(&rpc_url).json(&payload).send().await
                .and_then(|r| r.json::<serde_json::Value>()) {
                if let Some(list) = body["result"].as_array() {
                    let mut map = leaders.write().await;
                    // Prune old entries
                    map.retain(|slot, _| *slot >= current_slot.saturating_sub(50));
                    for (i, leader) in list.iter().enumerate() {
                        if let Some(l) = leader.as_str() {
                            map.insert(current_slot + i as u64, l.to_string());
                        }
                    }
                }
            }
        }
        // 500 slots ≈ 200s; refresh well before the window runs out
        tokio::time::sleep(Duration::from_secs(120)).await;
    }
}
```

## Submission windows

Validators produce 4 consecutive slots. Submitting bundles in the **first half** of a leader's rotation (slots 0–1 of 4) maximizes landing probability because the validator has more time to include your bundle:

```rust
/// Check if the current slot is in the optimal submission window
fn is_submission_window(slot: u64) -> bool {
    slot % 4 < 2  // first 2 of 4 consecutive leader slots
}
```

## gRPC providers

| Provider | URL format | Auth |
|----------|-----------|------|
| **Triton** | `https://grpc.triton.one:443` | x-token header |
| **SolInfra** | `https://grpc.solinfra.dev` | x-token header |
| **Helius** | `https://mainnet.helius-rpc.com/?api-key=KEY` | API key in URL |
| **Shyft** | `https://grpc.shyft.to` | x-token header |

## Connection state tracking

Track gRPC connection health for monitoring and dashboard display:

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GrpcStats {
    pub is_connected: bool,
    pub total_slots_received: u64,
    pub last_slot_received: u64,
    pub reconnection_count: u32,
    pub last_heartbeat: DateTime<Utc>,
}
```

## Common issues

| Issue | Symptom | Fix |
|-------|---------|-----|
| Token expired | `UNAUTHENTICATED` error | Refresh auth token, check provider dashboard |
| Rate limited | Dropped messages, gaps in slots | Reduce subscription breadth, upgrade plan |
| Network partition | Stream stops, no error | Heartbeat timeout detection → force reconnect |
| Backpressure | Memory growth, delayed slots | Process slot updates synchronously, don't buffer unboundedly |
