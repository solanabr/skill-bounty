# Real-Time Dashboard & Monitoring

## Architecture

A smart transaction dashboard uses **WebSockets** for real-time updates and **REST endpoints** for initial data loads. The backend is an Axum server that manages shared state across gRPC streams, Jito clients, and transaction trackers.

```
┌─────────────┐    WebSocket     ┌──────────────┐
│  React/Vite │◄────────────────►│  Axum Server │
│  Dashboard  │    /ws           │              │
│             │    REST          │  SharedState │◄── gRPC Slot Stream
│             │◄────────────────►│    (Arc<RW>) │◄── Tip Floor Poller
└─────────────┘    /api/*        │              │◄── Tx Tracker Tasks
                                 └──────────────┘
```

## Axum WebSocket server

```rust
use axum::{
    Router,
    extract::{State, ws::{WebSocket, WebSocketUpgrade, Message}},
    response::IntoResponse,
    routing::get,
};
use std::sync::Arc;

fn build_router(state: AppState) -> Router {
    Router::new()
        // REST endpoints for initial data
        .route("/api/status", get(get_status))
        .route("/api/transactions", get(get_transactions))
        .route("/api/slots", get(get_slots))
        .route("/api/tips", get(get_tips))
        .route("/api/ai-decisions", get(get_ai_decisions))
        // WebSocket for real-time updates
        .route("/ws", get(ws_handler))
        // CORS for frontend dev server
        .layer(cors_layer())
        .with_state(state)
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_ws(socket, state))
}

async fn handle_ws(mut socket: WebSocket, state: AppState) {
    let mut interval = tokio::time::interval(Duration::from_millis(500));

    loop {
        interval.tick().await;

        let payload = serde_json::json!({
            "type": "state_update",
            "slots": state.get_slots(),
            "grpc": state.get_grpc_stats(),
            "tips": state.get_tip_percentiles(),
            "transactions": state.get_transactions(),
            "ai_decisions": state.get_ai_decisions(),
        });

        if socket.send(Message::Text(payload.to_string())).await.is_err() {
            break; // client disconnected
        }
    }
}
```

## CORS configuration

For local development with a Vite frontend on a different port:

```rust
use tower_http::cors::{CorsLayer, Any};

fn cors_layer() -> CorsLayer {
    CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any)
}
```

## REST endpoint patterns

```rust
async fn get_status(State(state): State<AppState>) -> impl IntoResponse {
    let grpc = state.get_grpc_stats();
    let tips = state.get_tip_percentiles();
    let txs = state.get_transactions();

    Json(serde_json::json!({
        "grpc_connected": grpc.is_connected,
        "current_slot": grpc.last_slot_received,
        "total_slots": grpc.total_slots_received,
        "tip_p50": tips.p50,
        "tip_p95": tips.p95,
        "active_transactions": txs.iter().filter(|t| t.status == TxStatus::Submitted).count(),
        "total_transactions": txs.len(),
    }))
}

async fn get_transactions(State(state): State<AppState>) -> impl IntoResponse {
    Json(state.get_transactions().iter().map(|tx| {
        tracker::format_lifecycle_summary(tx)
    }).collect::<Vec<_>>())
}
```

## Thread-safe shared state

Use `Arc<RwLock<>>` for state shared across async tasks:

```rust
#[derive(Debug)]
pub struct AppStateInner {
    pub slots: VecDeque<SlotInfo>,          // Rolling window of recent slots
    pub tip_percentiles: TipPercentiles,    // Latest tip floor data
    pub transactions: HashMap<String, TxTracker>,  // All tracked transactions
    pub ai_decisions: VecDeque<AiDecision>, // Recent AI recovery decisions
    pub grpc_stats: GrpcStats,             // gRPC connection health
}

#[derive(Debug, Clone)]
pub struct AppState {
    inner: Arc<RwLock<AppStateInner>>,
}
```

### Bounded collections

Prevent unbounded memory growth in long-running processes:

```rust
impl AppState {
    pub fn add_slot(&self, info: SlotInfo) {
        let mut inner = self.inner.write().unwrap();
        if inner.slots.len() >= 50 {       // keep last 50 slots
            inner.slots.pop_back();
        }
        inner.slots.push_front(info);
    }

    pub fn add_ai_decision(&self, decision: AiDecision) {
        let mut inner = self.inner.write().unwrap();
        if inner.ai_decisions.len() >= 30 { // keep last 30 decisions
            inner.ai_decisions.pop_back();
        }
        inner.ai_decisions.push_front(decision);
    }
}
```

## Frontend WebSocket client (React/TypeScript)

```typescript
function useDashboardState() {
  const [state, setState] = useState<DashboardState | null>(null);

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3000/ws');

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'state_update') {
        setState(data);
      }
    };

    ws.onclose = () => {
      // Auto-reconnect after 2 seconds
      setTimeout(() => useDashboardState(), 2000);
    };

    return () => ws.close();
  }, []);

  return state;
}
```

## Dashboard components

A smart transaction dashboard typically includes:

1. **Slot visualizer** — Real-time slot progression from gRPC stream
2. **Tip floor chart** — p25/p50/p75/p95/p99 percentile distribution
3. **Transaction lifecycle** — Status progression with timing deltas
4. **AI decision log** — Diagnosis, reasoning, and recommended actions
5. **Fault injection panel** — Manual trigger for testing failure recovery
6. **gRPC health indicator** — Connection status and reconnection count

## Fault injection endpoints

For testing the AI recovery pipeline with real failures:

```rust
// Trigger a blockhash expiry failure
.route("/api/inject/stale-blockhash", post(inject_stale_blockhash))

// Trigger an insufficient tip failure
.route("/api/inject/low-tip", post(inject_low_tip))

async fn inject_stale_blockhash(State(state): State<AppState>) -> impl IntoResponse {
    // Fetch a blockhash from ~140 slots ago (near expiry)
    let (stale_hash, lvbh) = fetch_stale_blockhash(&rpc_url).await?;
    // Build and submit a bundle with this nearly-expired blockhash
    // The tracker will observe the genuine failure
    // The AI agent will diagnose and recover
}
```

## Server startup pattern

```rust
#[tokio::main]
async fn main() {
    tracing_subscriber::init();

    let state = AppState::new();
    let port = std::env::var("PORT").unwrap_or("3000".into());

    // Spawn background tasks
    tokio::spawn(grpc_client::start_slot_stream(state.clone(), grpc_url, grpc_token, rpc_url.clone()));
    tokio::spawn(jito_client::start_tip_updater(state.clone()));
    tokio::spawn(tracker::start_tx_tracker(state.clone(), rpc_url.clone()));

    // Start HTTP server
    let app = build_router(state);
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
```
