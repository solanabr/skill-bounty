# Bundle Analysis

How to track Jito bundle lifecycle, interpret inflight status signals, classify failures,
and read MEV-relevant network signals. Patterns derived from Sentry's `lifecycle.rs` (production mainnet).

---

## 1. Multi-Stage Lifecycle Tracking

A Solana transaction passes through three commitment levels. Track all three independently:

```rust
// Simultaneously poll:
// 1. Solana RPC — getSignatureStatuses (all commitment levels)
// 2. Jito inflight API — getInflightBundleStatuses (early rejection signal)

for poll in 1..=max_polls {
    tokio::time::sleep(Duration::from_millis(poll_interval_ms)).await;

    // === Solana RPC path ===
    match rpc_client.get_signature_statuses(&[sig]) {
        Ok(response) => {
            if let Some(Some(status)) = response.value.into_iter().next() {

                // Check for on-chain execution error
                if let Some(err) = &status.err {
                    run.classify_failure("on_chain_error", "execution",
                        "Check instruction logic and account state");
                    return;
                }

                // Record slot on first observation
                if run.landed_slot.is_none() {
                    run.landed_slot = Some(status.slot);
                }

                let level = format!("{:?}", status.confirmation_status.unwrap());

                // Processed
                if run.processed_at.is_none() {
                    run.processed_at = Some(Utc::now());
                }

                // Confirmed
                if (level == "Confirmed" || level == "Finalized") && run.confirmed_at.is_none() {
                    run.confirmed_at = Some(Utc::now());
                    run.status = BundleStatus::Landed;
                }

                // Finalized — stop polling
                if level == "Finalized" && run.finalized_at.is_none() {
                    run.finalized_at = Some(Utc::now());

                    // Log latency deltas
                    let p_to_c = (run.confirmed_at.unwrap() - run.processed_at.unwrap()).num_milliseconds();
                    let c_to_f = (run.finalized_at.unwrap() - run.confirmed_at.unwrap()).num_milliseconds();
                    info!("processed→confirmed: {}ms | confirmed→finalized: {}ms", p_to_c, c_to_f);
                    return;
                }
            }
        }
        Err(e) => warn!("RPC error (poll {}/{}): {}", poll, max_polls, e),
    }

    // === Jito inflight path (only if not yet processed) ===
    if run.processed_at.is_none() {
        check_jito_inflight(&client, jito_url, bundle_id, &mut run).await;
    }
}
```

---

## 2. Jito Inflight Bundle Status

Poll this endpoint **before** the transaction appears on Solana RPC to detect early rejections:

```rust
let body = json!({
    "jsonrpc": "2.0", "id": 1,
    "method": "getInflightBundleStatuses",
    "params": [[bundle_id]]
});

let resp = client.post(&format!("{}/api/v1/getInflightBundleStatuses", jito_url))
    .json(&body).send().await?
    .json::<serde_json::Value>().await?;

match resp.pointer("/result/value/0/status").and_then(|s| s.as_str()) {
    Some("Failed") => {
        // Jito-side rejection — never hits Solana RPC
        run.classify_failure("jito_rejection", "block_engine",
            "Check tip amount and leader schedule");
        return;
    }
    Some("Landed") => {
        // Jito reports landed — continue polling Solana RPC for commitment progression
        let slot = resp.pointer("/result/value/0/landed_slot").and_then(|s| s.as_u64());
        run.landed_slot = slot;
    }
    Some("Pending") => {
        // Still in flight — normal, keep polling
    }
    Some("Invalid") => {
        // Bundle ID not recognized by this Block Engine
        run.classify_failure("jito_rejection", "block_engine",
            "Bundle may have been submitted to wrong endpoint");
        return;
    }
    _ => {}
}
```

**Inflight status values:**

| Status | Meaning | Action |
|---|---|---|
| `Pending` | In Block Engine queue | Keep polling |
| `Landed` | Block Engine saw it land | Continue to RPC for commitment |
| `Failed` | Block Engine rejected it | Classify and abort |
| `Invalid` | Bundle ID not known | Check endpoint routing |

---

## 3. Lifecycle Data Schema

Every bundle run is serialized to JSONL with the full lifecycle timeline:

```rust
pub struct BundleRun {
    // Identity
    pub bundle_id: String,
    pub signature: String,
    pub tip_lamports: u64,
    pub tip_account: String,
    pub run_number: u32,

    // Status
    pub status: BundleStatus,          // Submitted | Pending | Landed | Failed | Invalid
    pub submitted_at: DateTime<Utc>,
    pub landed_at: Option<DateTime<Utc>>,

    // Commitment timeline
    pub submit_slot:   Option<u64>,
    pub landed_slot:   Option<u64>,
    pub processed_at:  Option<DateTime<Utc>>,
    pub confirmed_at:  Option<DateTime<Utc>>,
    pub finalized_at:  Option<DateTime<Utc>>,
    pub confirmation_source: Option<String>, // "yellowstone_stream" | "rpc_polling_fallback"

    // Failure classification
    pub failure_type:  Option<String>,  // machine-readable category
    pub failure_stage: Option<String>,  // where in the pipeline
    pub recovery:      Option<String>,  // human-readable remediation
    pub error_reason:  Option<String>,  // raw error text
}
```

**Dual-write to two paths:**
```rust
// Engine-local (for engine-scope analysis)
let log_path = env::var("LIFECYCLE_LOG_PATH").unwrap_or("lifecycle_log.jsonl".into());

// Project-level (for dashboard and agent consumption)
let project_log = Path::new(&env::var("LOGS_DIR").unwrap_or("../logs".into()))
    .join("lifecycle_log.jsonl");
```

Always write to both. This decouples the dashboard's read path from the engine's write path
and survives process restarts independently.

---

## 4. Latency Interpretation

The delta between commitment levels is the primary network health signal:

```
Processed → Confirmed delta
────────────────────────────
< 800ms    Excellent. Validators reach supermajority in ~2 slots.
800–2000ms Normal. Typical healthy mainnet conditions.
2000–5000ms Elevated. Some validator vote propagation delay.
> 5000ms   Congested. Consider increasing Jito tip by 20%.
> 15000ms  Critical congestion. AI agent should raise tip or hold.

Confirmed → Finalized delta
────────────────────────────
~12–14s    Normal. Requires ~31 additional confirmed blocks.
> 20s      Fork resolution happening — not a problem for most use cases.
```

> **Note:** The AI agent in Sentry uses `avgDeltaMs > 15_000` as the congestion
> threshold to automatically increase the tip by 20%.

---

## 5. MEV Signal Reading

Useful signals embedded in the lifecycle log for MEV analysis:

**Slot gap (submit → land):**
```
landed_slot - submit_slot
```
- 0–1 slots: Excellent. Bundle landed in the very next slot after submission.
- 2–3 slots: Normal.
- > 5 slots: Leader skipped, or Jito validators not in the schedule window.

**Tip efficiency:**
```
Did bundles with higher tips land in fewer slots?
landedRuns.sort_by(|a, b| a.tip_lamports.cmp(&b.tip_lamports))
```
Plot tip vs slot gap to tune your tip strategy for the current leader schedule.

**Sandwich detection (for analysis, not execution):**
To check if a transaction was sandwiched, compare:
1. The slot's pre-tx state (account balances, pool reserves) via `getBlock`
2. Your transaction's balance deltas via `getTransaction`
3. Post-tx state in the same slot

If a slot contains: [buy large] [your swap] [sell large] from the same MEV bot wallet,
you were sandwiched.

---

## 6. Failure Classification Reference

The full taxonomy of `failure_type` values logged by Sentry:

| `failure_type` | `failure_stage` | Cause |
|---|---|---|
| `blockhash_expired` | `pre_submission` | Stale or zeroed blockhash |
| `simulation_failure` | `pre_submission` | Instruction logic error caught in simulate |
| `jito_rejection` | `submission` | Non-rate-limit error from Jito (bad tip, invalid tx) |
| `jito_rejection` | `block_engine` | Jito inflight status = Failed or Invalid |
| `rate_limit_exhausted` | `submission` | All 4 retry attempts hit HTTP 429 or -32097 |
| `on_chain_error` | `execution` | `getSignatureStatuses` returned an error field |
| `confirmation_timeout` | `confirmation` | Processed but not confirmed within polling window |
| `not_landed` | `submission` | Never appeared on-chain during the tracking window |
| `zero_tip` | `submission` | Tip set to 0 lamports (fault injection test) |
| `stream_observed_on_chain_error` | `yellowstone_transaction_status` | Yellowstone detected on-chain error |

---

## 7. Polling Configuration

```rust
// Sentry defaults (tunable via env)
let max_polls: u32 = 15;
let poll_interval_ms: u64 = 4_000; // 4 seconds between polls
// Total tracking window: 15 × 4s = 60 seconds
```

60 seconds covers:
- Normal confirmation: ~1-3 polls (4-12s)
- Finalization: ~3-4 additional polls (12-16s)
- Extended congestion: up to 12 polls remaining before timeout

> Adjust `poll_interval_ms` down to `2_000` if you need finer-grained latency
> measurement. Adjust `max_polls` up if you're operating during known high-congestion periods.
