# Smart Transaction Patterns

## Blockhash management

### Why `processed` commitment for blockhashes

Solana blockhashes are valid for **150 slots (~60 seconds)**. The commitment level you use when fetching the blockhash determines how much of that window remains:

| Commitment | Lag behind tip | Remaining window | Use case |
|-----------|---------------|-----------------|----------|
| `processed` | 0 slots | ~60s (full) | **Default for time-sensitive txs** |
| `confirmed` | 1–3 slots | ~58s | Safe middle ground |
| `finalized` | ~31 slots (~13s) | ~47s | Only for non-time-sensitive operations |

**Rule: Always use `processed` for time-sensitive transactions.**

```rust
/// Fetch the freshest possible blockhash with full validity window
async fn fetch_latest_blockhash(rpc_url: &str) -> Result<(Hash, u64), String> {
    let payload = serde_json::json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getLatestBlockhash",
        "params": [{"commitment": "processed"}]
    });

    let body: serde_json::Value = reqwest::Client::new()
        .post(rpc_url).json(&payload).send().await?.json().await?;

    let value = &body["result"]["value"];
    let blockhash = Hash::from_str(value["blockhash"].as_str()?)?;
    let last_valid = value["lastValidBlockHeight"].as_u64()?;

    Ok((blockhash, last_valid))
}
```

### Blockhash caching strategy

Don't fetch a new blockhash for every transaction. Cache it and refresh every ~20 seconds:

```rust
struct BlockhashCache {
    hash: Hash,
    last_valid_block_height: u64,
    fetched_at: Instant,
}

impl BlockhashCache {
    fn is_stale(&self) -> bool {
        self.fetched_at.elapsed() > Duration::from_secs(20)
    }
}
```

## Compute budget instructions

Every transaction should set explicit compute limits and priority fees:

```rust
use solana_sdk::compute_budget::ComputeBudgetInstruction;

// Set compute unit limit — measure actual usage, add 20% buffer
let set_limit = ComputeBudgetInstruction::set_compute_unit_limit(200_000);

// Set priority fee in micro-lamports per compute unit
let set_price = ComputeBudgetInstruction::set_compute_unit_price(1_000);
```

### Priority fee guidelines

| Fee level | micro-lamports/CU | When to use |
|-----------|-------------------|-------------|
| 1–100 | Low priority | Background operations, no time pressure |
| 100–1,000 | Standard | Normal operations |
| 1,000–10,000 | High priority | Contended accounts, DeFi |
| 10,000–100,000 | Urgent | Time-critical MEV, arbitrage |
| 100,000+ | Emergency | Must-land-now scenarios |

### Measuring compute usage

Always measure actual CU consumption before setting limits:

```rust
// Simulate first to get actual CU usage
let sim_result = rpc.simulate_transaction(&tx).await?;
let actual_cu = sim_result.value.units_consumed.unwrap_or(200_000);
let cu_limit = (actual_cu as f64 * 1.2) as u32; // 20% buffer
```

## Bundle vs. standard transaction decision matrix

| Criterion | Use Jito Bundle | Use Standard Tx |
|-----------|----------------|----------------|
| **Atomicity needed** | ✅ Multi-tx operations | ❌ Single tx |
| **MEV protection** | ✅ Prevents sandwich attacks | ❌ Visible in mempool |
| **Guaranteed ordering** | ✅ Tx order preserved | ❌ Validator decides |
| **Tip cost** | 💰 Extra tip required | 🆓 Just priority fee |
| **Network** | ⚠️ Mainnet/Testnet only | ✅ All networks |
| **Failure mode** | 🔄 Bundle dropped entirely | 🔄 Tx can be retried individually |

## Leader skip detection

Jito bundles can only be executed by Jito-compatible validators. If the scheduled validator skips their slot, the bundle is dropped:

```rust
/// Detect if a leader skipped their slot by watching slot progression
fn detect_leader_skip(
    expected_leader: &str,
    actual_slot: u64,
    leader_schedule: &HashMap<u64, String>,
) -> bool {
    if let Some(expected) = leader_schedule.get(&actual_slot) {
        return expected != expected_leader;
    }
    false
}
```

### Recovery from leader skips:
1. Detect the skip via gRPC slot stream
2. Fetch the next Jito leader slot from the schedule
3. Rebuild with fresh blockhash
4. Resubmit to Block Engine targeting the new leader window

## Keypair parsing

Support both base58 and byte-array formats for private keys:

```rust
fn parse_keypair(key_str: &str) -> Result<Keypair, String> {
    // Try byte array format: [1,2,3,...,64]
    if key_str.starts_with('[') && key_str.ends_with(']') {
        let inner = &key_str[1..key_str.len()-1];
        let bytes: Vec<u8> = inner.split(',')
            .map(|s| s.trim().parse::<u8>())
            .collect::<Result<Vec<_>, _>>()
            .map_err(|_| "Invalid byte array")?;
        if bytes.len() != 64 {
            return Err(format!("Expected 64 bytes, got {}", bytes.len()));
        }
        return Keypair::from_bytes(&bytes)
            .map_err(|e| format!("Invalid keypair: {e}"));
    }

    // Decode as base58
    let bytes = bs58::decode(key_str).into_vec()
        .map_err(|e| format!("Invalid base58: {e}"))?;
    if bytes.len() != 64 {
        return Err(format!("Expected 64 bytes, got {}", bytes.len()));
    }
    Keypair::from_bytes(&bytes).map_err(|e| format!("Invalid keypair: {e}"))
}
```

## Transaction status enum

Model all possible states including AI recovery stages:

```rust
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum TxStatus {
    Created,           // Transaction built but not submitted
    Submitted,         // Sent to Jito Block Engine or RPC
    Simulating,        // Running simulation
    SimulatedSuccess,  // Simulation passed
    SimulatedFailed,   // Simulation failed
    Landed,            // Confirmed on-chain
    Expired,           // Blockhash expired or watchdog timeout
    Failed,            // On-chain error or unrecoverable
    AIReviewing,       // AI agent analyzing failure
    AIRetrying,        // AI agent resubmitting with adjusted params
}
```

## Environment configuration

Essential environment variables for a smart transaction stack:

```env
# Solana RPC (HTTPS + WSS)
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_WSS_URL=wss://api.mainnet-beta.solana.com/

# Jito Block Engine
JITO_BLOCK_ENGINE_URL=https://mainnet.block-engine.jito.wtf

# Yellowstone gRPC (provider-specific)
SOLANA_GRPC_URL=https://grpc.your-provider.com:443
SOLANA_GRPC_TOKEN=your_auth_token

# AI Recovery Agent
GEMINI_API_KEY=your_gemini_api_key

# Wallet
SENDER_PRIVATE_KEY=your_base58_private_key
```
