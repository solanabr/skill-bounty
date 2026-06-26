# Transaction Landing

How to construct, simulate, submit, and retry Jito-powered Solana transactions.
Patterns derived from Sentry's `engine/src/jito.rs` (production mainnet).

---

## 1. Transaction Anatomy

Every Sentry bundle is a **single transaction** with exactly two instructions:

```rust
// Instruction 1: SPL Memo (diagnostic / bundle identification)
let memo_ix = Instruction {
    program_id: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr".parse()?,
    accounts: vec![AccountMeta::new_readonly(keypair.pubkey(), true)],
    data: memo_text.as_bytes().to_vec(), // e.g. "Sentry | bounty demo"
};

// Instruction 2: SOL tip transfer to Jito tip account
let tip_ix = system_instruction::transfer(
    &keypair.pubkey(),
    &tip_account_pubkey,
    tip_lamports,
);
```

> **Rule:** The tip instruction must be the last instruction in the transaction.
> Jito reads it to classify the bundle. Memo goes first.

---

## 2. Dynamic Tip Calculation

**Never hardcode tips.** Always fetch the live Jito floor first.

```rust
pub async fn get_dynamic_tip(_rpc_url: &str) -> Result<u64> {
    let resp = reqwest::Client::new()
        .get("https://bundles.jito.wtf/api/v1/bundles/tip_floor")
        .send().await?
        .json::<Vec<serde_json::Value>>().await?;

    if let Some(p75_sol) = resp.first()
        .and_then(|v| v.get("landed_tips_75th_percentile"))
        .and_then(|v| v.as_f64())
    {
        let lamports = (p75_sol * 1_000_000_000.0) as u64;
        // CLAMP: floor 30k (Jito minimum), cap 100k (budget protection)
        return Ok(lamports.max(30_000).min(100_000));
    }

    Ok(30_000) // fallback floor
}
```

**Tip bounds:**
| Bound | Value | Reason |
|---|---|---|
| Floor | 30,000 lamports | Jito rejects zero or sub-floor tips |
| Cap (local) | 100,000 lamports | Budget protection for automation |
| Cap (LLM path) | 150,000 lamports | Extended range when AI recommends congestion premium |

**Use `landed_tips_75th_percentile`** — not the median, not the max.
p75 gives competitive inclusion without overpaying in normal conditions.

---

## 3. Tip Account Selection

```rust
// Fetch live tip accounts (they can rotate)
let tip_resp = client.post(&format!("{}/api/v1/bundles", jito_url))
    .json(&json!({"jsonrpc":"2.0","id":1,"method":"getTipAccounts","params":[]}))
    .send().await?
    .json::<serde_json::Value>().await?;

let tip_accounts: Vec<String> = tip_resp["result"]
    .as_array()
    .map(|a| a.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
    .unwrap_or_default();

// Hardcoded fallback (8 known addresses, stable as of 2025)
const JITO_TIP_ACCOUNTS: &[&str] = &[
    "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
    "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY",
    // ... (8 total)
];

// Always randomise — don't always send to the same account
let tip_account = tip_accounts.choose(&mut rng).expect("non-empty");
```

> **Rule:** Always fetch `getTipAccounts` live. Fall back to hardcoded only if the response is empty.
> Always randomise selection — routing all tips to one account can trigger pattern detection.

---

## 4. Pre-Submission Simulation

Always simulate before submitting. Simulation catches instruction logic errors and account imbalances
without spending SOL.

```rust
// Use a FRESH blockhash for simulation (not the final submission blockhash)
let sim_blockhash = rpc_client.get_latest_blockhash()?;
let sim_tx = Transaction::new(&[keypair], sim_message, sim_blockhash);

match rpc_client.simulate_transaction(&sim_tx) {
    Ok(result) => {
        if let Some(err) = &result.value.err {
            // Classify and return early — don't submit
            run.classify_failure("simulation_failure", "pre_submission",
                "Check instruction logic, account balances, and compute budget");
            return Ok(run);
        }
        info!("Simulation OK: {} CUs used", result.value.units_consumed.unwrap_or(0));
    }
    Err(e) => {
        warn!("Simulation RPC error (non-fatal, proceeding): {}", e);
        // RPC error ≠ simulation failure. Proceed, but log the warning.
    }
}
```

**Key distinction:**
- `simulate_transaction` returning an `err` → **abort, classify, return**
- `simulate_transaction` itself returning an `Err(e)` → **warn and continue** (transient RPC issue)

---

## 5. Final Transaction Construction and Submission

```rust
// Fetch a SECOND fresh blockhash for the real tx (simulation consumed the first)
let recent_blockhash = rpc_client.get_latest_blockhash()?;
let tx = Transaction::new(&[keypair], message, recent_blockhash);

// Serialize: bincode → base64
let tx_base64 = base64::engine::general_purpose::STANDARD
    .encode(bincode::serialize(&tx)?);

// Submit via Jito sendTransaction (NOT sendBundle)
let body = json!({
    "jsonrpc": "2.0", "id": 1,
    "method": "sendTransaction",
    "params": [tx_base64, {"encoding": "base64"}]
});

let resp = client.post(&format!("{}/api/v1/transactions", jito_url))
    .json(&body).send().await?;

// Capture x-bundle-id header BEFORE consuming the body
let bundle_id = resp.headers()
    .get("x-bundle-id")
    .and_then(|v| v.to_str().ok())
    .map(|s| s.to_string());
```

> **Rule:** Capture `x-bundle-id` from the **response header**, not the JSON body result.
> The JSON `result` field returns the tx signature. The header contains the bundle ID
> needed for `getInflightBundleStatuses` tracking.

---

## 6. Exponential Backoff Retry (Rate Limiting)

```rust
let max_retries = 4;
for attempt in 1..=max_retries {
    let resp = client.post(&send_tx_url).json(&body).send().await?;

    if let Some(error) = parsed.get("error") {
        let code = error["code"].as_i64().unwrap_or(0);

        if code == -32097 || resp_status == 429 {
            // Jito rate limit — backoff and retry
            let backoff = 2u64 * attempt as u64; // 2s, 4s, 6s, 8s
            tokio::time::sleep(Duration::from_secs(backoff)).await;
            continue;
        }

        // Any other error code = genuine rejection, do not retry
        run.classify_failure("jito_rejection", "submission",
            "Transaction rejected by Jito block engine");
        return Ok(run);
    }

    // Success
    break;
}
```

**Backoff schedule:**

| Attempt | Delay |
|---|---|
| 1 | 2s |
| 2 | 4s |
| 3 | 6s |
| 4 | 8s |

**Error codes:**
- `-32097` or HTTP `429` → Rate limited → retry with backoff
- Any other code → Genuine rejection → classify as `jito_rejection`, return immediately

---

## 7. Failure Classification

Every failed run gets structured metadata for downstream analysis:

```rust
run.classify_failure(
    "blockhash_expired",   // failure_type (machine-readable)
    "pre_submission",      // failure_stage (where it happened)
    "Forced expired blockhash — retry with getLatestBlockhash", // recovery
);
```

**Complete failure taxonomy:**

| `failure_type` | `failure_stage` | Trigger |
|---|---|---|
| `blockhash_expired` | `pre_submission` | `Hash::default()` used (fault injection or stale hash) |
| `simulation_failure` | `pre_submission` | `simulate_transaction` returned an error |
| `jito_rejection` | `submission` | Non-rate-limit error code from Jito |
| `rate_limit_exhausted` | `submission` | All 4 retry attempts hit `-32097`/`429` |
| `on_chain_error` | `execution` | `getSignatureStatuses` returned an error field |
| `confirmation_timeout` | `confirmation` | Processed but not confirmed within polling window |
| `not_landed` | `submission` | Never appeared on-chain during polling window |

---

## 8. Autonomous Retry

When a non-injected failure occurs, rebuild completely:

```rust
// 1. Fresh blockhash (old one may be expired)
let fresh_blockhash = rpc_client.get_latest_blockhash()?;
// 2. Fresh tip from Jito floor (network conditions may have changed)
let fresh_tip = get_dynamic_tip(&rpc_url).await?;
// 3. Rebuild and resubmit
// Log the retry as a NEW entry with `recovery` field describing what changed
```

> **Rule:** Never reuse the same blockhash on retry. The reason for the failure
> is often a stale blockhash — reusing it guarantees the retry also fails.

---

## 9. Fault Injection for Testing

Test your failure classification system with intentional faults:

```rust
// Expired blockhash test
let blockhash = if std::env::var("FORCE_EXPIRED_HASH").is_ok() {
    solana_sdk::hash::Hash::default() // all zeros — immediately invalid
} else {
    rpc_client.get_latest_blockhash()?
};

// Zero-tip test (set FAIL_TEST=zero-tip)
// Forces tip to 0 lamports — Jito rejects any zero-tip bundle
```

These let you verify that your failure classifier correctly tags `blockhash_expired`
and `jito_rejection` without burning real SOL on intentional failures.
