# Jito Bundle Construction & Submission

## Jito tip accounts (mainnet & testnet)

These 8 tip accounts are hardcoded into the Jito Block Engine. Select one randomly per bundle to distribute load:

```rust
const JITO_TIP_ACCOUNTS: [&str; 8] = [
    "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe",
    "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
    "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY",
    "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL",
    "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt",
    "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh",
    "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5",
    "3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT",
];
```

## Bundle structure

A Jito bundle is a list of 1–5 base58-encoded, fully-signed transactions submitted atomically. The **last transaction must include a tip** to one of the 8 Jito tip accounts.

### Standard bundle layout

```
Transaction 0: [ComputeBudgetLimit, ComputeBudgetPrice, UserInstruction(s), TipTransfer]
```

For multi-transaction bundles:
```
Transaction 0: [UserInstructions...]   ← no tip
Transaction 1: [UserInstructions...]   ← no tip
Transaction 2: [ComputeBudget, Tip]    ← tip goes in the LAST tx
```

## Building a Jito bundle (Rust)

```rust
use solana_sdk::{
    compute_budget::ComputeBudgetInstruction,
    instruction::{AccountMeta, Instruction},
    message::Message,
    pubkey::Pubkey,
    signature::{Keypair, Signer},
    system_instruction,
    transaction::Transaction,
    hash::Hash,
};

/// Minimum tip — Jito Block Engine rejects tips below 1000 lamports
const MIN_TIP_SOL: f64 = 0.000001;

fn build_jito_bundle(
    payer: &Keypair,
    recent_blockhash: Hash,
    tip_sol: f64,
    cu_limit: u32,
    cu_price_micro: u64,
) -> Result<(Vec<String>, String), String> {
    let tip_lamports = (tip_sol * 1_000_000_000.0) as u64;
    let tip_account = random_tip_account(); // randomly select from 8 accounts

    // 1. Compute budget instructions
    let set_limit = ComputeBudgetInstruction::set_compute_unit_limit(cu_limit);
    let set_price = ComputeBudgetInstruction::set_compute_unit_price(cu_price_micro);

    // 2. Your application instruction(s)
    let memo_ix = Instruction {
        program_id: Pubkey::from_str("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr").unwrap(),
        accounts: vec![AccountMeta::new(payer.pubkey(), true)],
        data: b"my-bundle-payload".to_vec(),
    };

    // 3. Tip transfer — ALWAYS last instruction
    let tip_ix = system_instruction::transfer(&payer.pubkey(), &tip_account, tip_lamports);

    // 4. Build, sign, serialize
    let message = Message::new(&[set_limit, set_price, memo_ix, tip_ix], Some(&payer.pubkey()));
    let mut tx = Transaction::new_unsigned(message);
    tx.try_sign(&[payer], recent_blockhash)
        .map_err(|e| format!("Signing failed: {e}"))?;

    let serialized = bincode::serialize(&tx).map_err(|e| format!("Serialize failed: {e}"))?;
    let encoded = bs58::encode(&serialized).into_string();
    let signature = tx.signatures[0].to_string();

    Ok((vec![encoded], signature))
}
```

## Submitting a bundle

Send the bundle to the Jito Block Engine via JSON-RPC:

```rust
async fn submit_bundle(jito_url: &str, bundle: &[String]) -> Result<String, String> {
    let client = reqwest::Client::new();

    let payload = serde_json::json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "sendBundle",
        "params": [bundle]
    });

    let url = format!("{}/api/v1/bundles", jito_url);

    let response = client.post(&url).json(&payload).send().await
        .map_err(|e| format!("HTTP failed: {e}"))?;

    let body: serde_json::Value = response.json().await
        .map_err(|e| format!("Parse failed: {e}"))?;

    if let Some(error) = body.get("error") {
        return Err(format!("Jito RPC error: {}", error));
    }

    Ok(body["result"].as_str().unwrap_or("unknown").to_string())
}
```

### Block Engine endpoints

| Network | URL |
|---------|-----|
| **Mainnet** | `https://mainnet.block-engine.jito.wtf` |
| **Testnet** | `https://dallas.testnet.block-engine.jito.wtf` |

> **Important**: Jito does NOT operate on Devnet. Use Mainnet or Testnet only.

## Tip floor percentiles

Query the public tip floor API to understand current tip competition:

```rust
/// Fetch current Jito tip floor distribution
async fn fetch_tip_floor() -> Result<TipPercentiles, String> {
    let url = "https://bundles.jito.wtf/api/v1/bundles/tip_floor";
    let entries: Vec<TipFloorEntry> = reqwest::get(url).await?.json().await?;
    let entry = entries.first().ok_or("Empty response")?;

    Ok(TipPercentiles {
        p25: entry.landed_tips_25th_percentile,
        p50: entry.landed_tips_50th_percentile,
        p75: entry.landed_tips_75th_percentile,
        p95: entry.landed_tips_95th_percentile,
        p99: entry.landed_tips_99th_percentile,
    })
}
```

### Dynamic tip calculation

Scale the tip based on retry count to improve landing probability:

```rust
fn calculate_dynamic_tip(tips: &TipPercentiles, retry_count: u32) -> f64 {
    let base_tip = tips.p75;                           // start at 75th percentile
    let multiplier = 1.0 + (retry_count as f64 * 0.5); // +50% per retry
    let tip = base_tip * multiplier;
    tip.min(tips.p99).max(MIN_TIP_SOL)                 // clamp to [min, p99]
}
```

**Strategy guideline**:
- **p50**: Budget submissions, can tolerate higher failure rate
- **p75**: Default for production. Good landing rate with reasonable cost
- **p95**: Priority submissions. Near-guaranteed landing in normal conditions
- **p99**: Emergency only. Maximum cost, only when time is critical

## Common errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Bundle tip is too low` | Tip below 1000 lamports | Increase tip to at least `MIN_TIP_SOL` |
| `Bundle contains an already processed transaction` | Stale blockhash or duplicate | Fetch fresh blockhash, rebuild |
| `Bundle landed in a different slot` | Leader rotation | No action needed — this is informational |
| `Bundle dropped` | Leader skipped their slot | Resubmit with fresh blockhash for next Jito leader window |

## Tip updater pattern

Poll the tip floor every 10 seconds to keep dynamic tips accurate:

```rust
async fn start_tip_updater(state: AppState) {
    loop {
        if let Err(e) = fetch_tip_floor(&state).await {
            warn!("Failed to fetch tip floor: {e}");
        }
        tokio::time::sleep(Duration::from_secs(10)).await;
    }
}
```
