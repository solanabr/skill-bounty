# Transaction Lifecycle Tracking

## Commitment levels

Solana transactions progress through three commitment levels:

| Level | Meaning | Latency from submit | Use case |
|-------|---------|---------------------|----------|
| **Processed** | Validator executed the tx and updated local state | ~400ms–1s | Earliest confirmation, not safe for high-value |
| **Confirmed** | 66.7%+ of validator stake has voted on the block | ~1–3s | Safe for most applications |
| **Finalized** | 31+ blocks built on top; irreversible | ~13–15s | Settlement, bridges, custody systems |

### Lifecycle flow

```
Submitted → Processed → Confirmed → Finalized
    │            │            │           │
    │            │            │           └── Irreversible. 31+ confirmations.
    │            │            └── Supermajority vote. Safe for UI updates.
    │            └── Local validator state. Can be rolled back on fork.
    └── Bundle sent to Jito Block Engine or standard RPC.
```

## WebSocket signature tracking

The most efficient way to track commitment progression is `signatureSubscribe`. It fires exactly once per commitment level when a signature reaches that level:

```rust
use solana_pubsub_client::nonblocking::pubsub_client::PubsubClient;
use solana_rpc_client_api::config::RpcSignatureSubscribeConfig;
use solana_sdk::commitment_config::{CommitmentConfig, CommitmentLevel};

async fn subscribe_commitment(
    ws_url: &str,
    signature: &Signature,
    level: CommitmentLevel,
) {
    let client = PubsubClient::new(ws_url).await.unwrap();

    let config = RpcSignatureSubscribeConfig {
        commitment: Some(CommitmentConfig { commitment: level }),
        enable_received_notification: Some(false),
    };

    let (mut notifications, unsub) = client
        .signature_subscribe(signature, Some(config))
        .await
        .unwrap();

    if let Some(response) = notifications.next().await {
        let slot = response.context.slot;
        match response.value {
            RpcSignatureResult::ProcessedSignature(ps) => {
                if let Some(err) = ps.err {
                    // Transaction failed on-chain
                    handle_failure(err);
                } else {
                    // Reached target commitment
                    record_stage(level, slot);
                }
            }
            RpcSignatureResult::ReceivedSignature(_) => {
                // Transaction received by validator (not yet executed)
            }
        }
    }

    let _ = unsub().await;
}
```

### Dual-stream pattern

Subscribe to both `processed` and `confirmed` simultaneously for the fastest progression updates:

```rust
// Spawn parallel WebSocket subscriptions
for level in ["processed", "confirmed"] {
    let state = state.clone();
    let sig = signature;
    let ws = ws_url.clone();
    tokio::spawn(async move {
        subscribe_commitment(&ws, &sig, parse_level(level)).await;
    });
}

// RPC polling backstop for finalization (no WS support for finalized)
tokio::spawn(async move {
    poll_finalization(rpc_url, signature).await;
});
```

## RPC polling backstop

WebSocket connections can drop. Always run an RPC polling backstop that catches missed events and handles finalization (which has no reliable WS notification):

```rust
async fn poll_signature_status(
    client: &reqwest::Client,
    rpc_url: &str,
    sig: &str,
) -> Result<Option<(String, Option<u64>, Option<String>)>, String> {
    let payload = serde_json::json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getSignatureStatuses",
        "params": [[sig], {"searchTransactionHistory": true}]
    });

    let body: serde_json::Value = client.post(rpc_url)
        .json(&payload).send().await?.json().await?;

    let status = &body["result"]["value"][0];
    if status.is_null() { return Ok(None); }

    let confirmation = status["confirmationStatus"].as_str()
        .unwrap_or("unknown").to_string();
    let slot = status["slot"].as_u64();
    let err = if status["err"].is_null() { None }
              else { Some(status["err"].to_string()) };

    Ok(Some((confirmation, slot, err)))
}
```

## Blockhash expiry detection

Solana blockhashes are valid for **150 slots (~60 seconds)**. If a bundle doesn't land within this window, it's permanently dropped. Detect expiry by comparing the current block height to the transaction's `lastValidBlockHeight`:

```rust
async fn check_blockhash_expiry(
    client: &reqwest::Client,
    rpc_url: &str,
    last_valid_block_height: u64,
) -> bool {
    let payload = serde_json::json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getBlockHeight",
        "params": [{"commitment": "confirmed"}]
    });

    if let Ok(body) = client.post(rpc_url).json(&payload).send().await
        .and_then(|r| r.json::<serde_json::Value>()) {
        if let Some(height) = body["result"].as_u64() {
            return height > last_valid_block_height;
        }
    }
    false
}
```

## Lifecycle data model

Track the full lifecycle with timestamps, slots, and computed deltas:

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TxTracker {
    pub id: String,
    pub signature: Option<String>,
    pub status: TxStatus,
    pub tip_sol: f64,
    pub cu_limit: u32,
    pub cu_price_micro: u64,
    pub slot_target: u64,
    pub slot_landed: Option<u64>,
    pub retries: u32,
    pub error_reason: Option<String>,

    // Commitment progression timestamps
    pub submitted_at: Option<DateTime<Utc>>,
    pub processed_at: Option<DateTime<Utc>>,
    pub confirmed_at: Option<DateTime<Utc>>,
    pub finalized_at: Option<DateTime<Utc>>,

    // Slots at each stage
    pub slot_processed: Option<u64>,
    pub slot_confirmed: Option<u64>,
    pub slot_finalized: Option<u64>,

    // Blockhash validity bound
    pub last_valid_block_height: Option<u64>,
}
```

### Lifecycle JSON output

Generate a structured lifecycle summary with latency deltas between stages:

```rust
fn lifecycle_summary(tx: &TxTracker) -> serde_json::Value {
    let delta = |a: Option<DateTime<Utc>>, b: Option<DateTime<Utc>>| {
        match (a, b) { (Some(a), Some(b)) => Some((b - a).num_milliseconds()), _ => None }
    };

    serde_json::json!({
        "lifecycle": {
            "submitted_at": tx.submitted_at.map(|t| t.to_rfc3339()),
            "processed_at": tx.processed_at.map(|t| t.to_rfc3339()),
            "confirmed_at": tx.confirmed_at.map(|t| t.to_rfc3339()),
            "finalized_at": tx.finalized_at.map(|t| t.to_rfc3339()),
            "submit_to_processed_ms": delta(tx.submitted_at, tx.processed_at),
            "processed_to_confirmed_ms": delta(tx.processed_at, tx.confirmed_at),
            "confirmed_to_finalized_ms": delta(tx.confirmed_at, tx.finalized_at),
        }
    })
}
```

## Watchdog pattern

Combine WebSocket streams with a polling watchdog that handles timeouts, expiry, and finalization:

```rust
async fn watch_transaction(state: AppState, tx_id: String, sig: String, rpc_url: String) {
    // 1. Spawn WS subscriptions for processed + confirmed
    // 2. Run polling loop as backstop
    let started = Utc::now();
    let max_watch = chrono::Duration::seconds(300);

    loop {
        tokio::time::sleep(Duration::from_secs(3)).await;

        let tx = state.get_tx(&tx_id);

        // Terminal states — stop watching
        if tx.finalized_at.is_some() || tx.status == TxStatus::Failed { return; }

        // Poll RPC for status
        match poll_signature_status(&client, &rpc_url, &sig).await {
            Ok(Some(("finalized", slot, None))) => {
                state.record_stage(&tx_id, Finalized, slot);
                return;
            }
            Ok(None) => {
                // Signature unknown — check blockhash expiry
                if check_blockhash_expiry(&client, &rpc_url, tx.last_valid_block_height).await {
                    state.mark_expired(&tx_id, "Blockhash expired before landing");
                    return;
                }
            }
            _ => {}
        }

        // Global timeout
        if Utc::now() - started > max_watch {
            state.mark_expired(&tx_id, "Watchdog timeout: no confirmation after 300s");
            return;
        }
    }
}
```

## Interpreting lifecycle deltas

| Delta | Healthy range | What it tells you |
|-------|--------------|-------------------|
| Submit → Processed | 400ms–1.5s | Bundle inclusion speed. High = congestion or bad leader targeting. |
| Processed → Confirmed | 600ms–1.2s | Consensus convergence. High = network stress, fork splits. |
| Confirmed → Finalized | 12–15s | Always ~31 slots. Abnormal values indicate serious issues. |
