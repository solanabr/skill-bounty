# Stream Intelligence

How to use Yellowstone gRPC efficiently on Solana — stream limits, slot polling strategy,
transaction status subscriptions, and connection management.
Patterns derived from Sentry's `engine/src/geyser.rs` (production mainnet).

---

## 1. The Stream Budget Problem

Most Yellowstone plans provide **1 concurrent gRPC stream**. The naive approach is to subscribe
to everything through that single stream. This is wrong — stream contention causes connection
failures on every run.

**Sentry's solution: separate concerns by transport:**

```
┌─────────────────────────────────────────────────────────┐
│                    STREAM BUDGET                        │
│                                                         │
│  Slot tracking     → RPC polling (400ms interval)       │
│                      uses NO stream quota               │
│                                                         │
│  Tx confirmation   → Yellowstone gRPC stream            │
│                      1 stream, used only when needed    │
│                                                         │
│  Result: gRPC stream available 100% of runs             │
└─────────────────────────────────────────────────────────┘
```

> **Rule:** Never use your gRPC stream for polling data that can be fetched via RPC.
> Reserve gRPC exclusively for low-latency event subscriptions (tx confirmation, account changes).

---

## 2. High-Frequency Slot Polling via RPC

Replace a permanent slot subscription with a background RPC poll loop:

```rust
// Shared atomic — updated every 400ms, read from anywhere
let slot_cache = Arc::new(AtomicU64::new(0));
let notify = Arc::new(tokio::sync::Notify::new());

// Spawn once, runs for the process lifetime
let slot_clone = slot_cache.clone();
let notify_clone = notify.clone();
tokio::spawn(async move {
    let client = reqwest::Client::new();
    loop {
        let body = json!({
            "jsonrpc": "2.0", "id": 1,
            "method": "getSlot",
            "params": [{"commitment": "processed"}]
        });
        if let Ok(resp) = client.post(&rpc_url).json(&body).send().await {
            if let Ok(json) = resp.json::<serde_json::Value>().await {
                if let Some(slot) = json["result"].as_u64() {
                    slot_cache.store(slot, Ordering::Relaxed);
                    notify.notify_waiters(); // wake dashboard SSE, submission loop, etc.
                }
            }
        }
        tokio::time::sleep(Duration::from_millis(400)).await; // 1 poll per slot
    }
});
```

**Why 400ms?** Solana slots are ~400ms each. Polling at 400ms gives sub-slot resolution
(you see every slot) at zero gRPC cost.

**Read the slot anywhere:**
```rust
let current_slot = slot_cache.load(Ordering::Relaxed);
```

---

## 3. Transaction Status Watcher (Yellowstone)

Open the gRPC stream **only after** a transaction is submitted, and **only** to watch for
that specific signature. Close it once detected.

```rust
pub async fn watch_transaction_status_with_ready(
    endpoint: String,
    token: String,
    signature: String,
    timeout_secs: u64,
    ready_tx: oneshot::Sender<()>,  // signals submission can start
) -> Result<Option<StreamTxStatus>> {
    let tls_config = tonic::transport::ClientTlsConfig::new().with_webpki_roots();
    let mut client = GeyserGrpcClient::build_from_shared(endpoint)?
        .x_token(Some(token))?
        .tls_config(tls_config)?
        .connect()
        .await?;

    // Filter: only this wallet's non-vote, non-failed transactions
    let mut transactions = HashMap::new();
    transactions.insert("sentry_watch".to_string(), SubscribeRequestFilterTransactions {
        vote: Some(false),
        failed: Some(false),
        signature: None,                          // filter by account, not signature
        account_include: vec![wallet_pubkey],     // only our wallet's txs
        account_exclude: vec![],
        account_required: vec![],
    });

    let request = SubscribeRequest {
        transactions,
        commitment: Some(CommitmentLevel::Confirmed as i32),
        ..Default::default()
    };

    let (mut sink, mut stream) = client.subscribe_with_request(Some(request)).await?;

    // CRITICAL: signal the caller that the stream is open BEFORE waiting
    // This lets the submission happen while we're already watching
    let _ = ready_tx.send(());

    while let Some(msg) = stream.next().await {
        match msg?.update_oneof {
            Some(UpdateOneof::Transaction(tx_update)) => {
                if let Some(tx) = tx_update.transaction {
                    if let Ok(sig) = Signature::try_from(tx.signature.as_slice()) {
                        if sig == parsed_target_signature {
                            // Found it — return immediately
                            return Ok(Some(StreamTxStatus {
                                slot: tx_update.slot,
                                observed_at: Utc::now(),
                                err: tx.meta.and_then(|m| m.err).map(|e| format!("{:?}", e)),
                                ..
                            }));
                        }
                    }
                }
            }
            // Keep the connection alive with ping/pong
            Some(UpdateOneof::Ping(_)) => {
                let _ = sink.send(SubscribeRequest {
                    ping: Some(SubscribeRequestPing { id: 1 }),
                    ..Default::default()
                }).await;
            }
            _ => {}
        }
    }
    Ok(None)
}
```

---

## 4. The Ready Channel Pattern

The `oneshot::Sender<()>` is the key to race-free stream-before-submit ordering:

```rust
// In the main submission loop:
let (ready_tx, ready_rx) = oneshot::channel::<()>();

// Spawn the watcher — it opens the stream, then fires ready_tx
let watch_handle = tokio::spawn(
    watch_transaction_status_with_ready(endpoint, token, sig, 25, ready_tx)
);

// Wait for the stream to be open BEFORE submitting
ready_rx.await.expect("stream ready signal");

// NOW submit — the stream is guaranteed to be watching
let run = build_and_submit_bundle(...).await?;

// Wait for confirmation from the stream
let stream_result = watch_handle.await?;
```

**Why this matters:** If you submit before the stream is open, the transaction can land and
be confirmed before the subscription is even established. You miss it, fall back to RPC polling,
and record `rpc_polling_fallback` instead of `yellowstone_stream`. On a plan with 1 gRPC stream,
this also means a wasted stream slot.

---

## 5. Ping/Pong Keep-Alive

Yellowstone streams close if there's no activity within the server's heartbeat window.
Always handle `Ping` messages:

```rust
Some(UpdateOneof::Ping(_)) => {
    let _ = sink.send(SubscribeRequest {
        ping: Some(SubscribeRequestPing { id: 1 }),
        ..Default::default()
    }).await;
}
```

Missing this causes streams to silently drop after ~30 seconds of low-volume subscription.

---

## 6. TLS Configuration

Yellowstone gRPC endpoints require TLS with system root certificates:

```rust
// Always use webpki-roots for production endpoints
let tls_config = tonic::transport::ClientTlsConfig::new().with_webpki_roots();

// Cargo.toml requirement:
// tonic = { version = "0.14", features = ["tls-webpki-roots"] }
```

Do NOT use `ClientTlsConfig::new()` without `.with_webpki_roots()` — the connection
will fail with a certificate validation error on `grpc.solinfra.dev` and similar endpoints.

---

## 7. Timeout Wrapping

Always wrap gRPC watches with a timeout. Streams that never see the target signature
(e.g., the tx never landed) must not hang indefinitely:

```rust
match timeout(Duration::from_secs(timeout_secs), watch_future).await {
    Ok(result) => result,
    Err(_) => {
        warn!("Yellowstone watch timed out after {}s — falling back to RPC", timeout_secs);
        Ok(None) // None triggers the RPC fallback path
    }
}
```

Default timeout: **25 seconds** (enough for 60+ slots at 400ms/slot, covering normal confirmation
plus mild congestion, but short enough to fail fast on genuine non-landing).

---

## 8. Confirmation Source Tagging

Always record how confirmation was detected so you can analyse stream vs. fallback rates:

```rust
pub struct StreamTxStatus {
    pub signature: String,
    pub slot: u64,
    pub observed_at: DateTime<Utc>,
    pub err: Option<String>,
}

// In lifecycle tracking:
if let Some(stream_result) = yellowstone_result {
    run.confirmation_source = Some("yellowstone_stream".to_string());
    run.confirmed_at = Some(stream_result.observed_at);
    run.landed_slot = Some(stream_result.slot);
} else {
    // Fell through to RPC polling
    run.confirmation_source = Some("rpc_polling_fallback".to_string());
}
```

**Expected in production:** `yellowstone_stream` on every run when stream budget is managed correctly.
`rpc_polling_fallback` should appear only on genuine gRPC transport failures.

---

## 9. Cargo Dependencies

```toml
[dependencies]
yellowstone-grpc-client = "12.1.0+solana.3.1.9"
yellowstone-grpc-proto  = "12.1.0+solana.3.1.9"
tonic = { version = "0.14", features = ["tls-webpki-roots"] }
tokio = { version = "1", features = ["full"] }
futures = "0.3"

[build-dependencies]
# Required for proto compilation
tonic-build = "0.14"
```

`build.rs` must tell Cargo to use the system `protoc`:
```rust
fn main() {
    println!("cargo:rerun-if-changed=build.rs");
}
```
Install `protobuf-compiler` on your build host (`apt install protobuf-compiler` or `brew install protobuf`).
