# Rust Coding Rules for Solana Transaction Infrastructure

These rules are mandatory for all Rust code developed in the Smart Transaction Stack. They ensure high-reliability, low-latency, and crash-resilient transaction execution.

---

## 1. Blockhash & Commitment Management

### Rule: Maximize Blockhash Validity Window
* **Do**: Always use `CommitmentConfig::processed()` when fetching the recent blockhash for time-sensitive transactions or Jito bundles.
* **Avoid**: Never use `finalized()` commitment for fetching blockhashes. A finalized blockhash is already ~13-15 seconds (30+ slots) old, which reduces the transaction's 60-second survival window by 25%.

```rust
// CORRECT
let blockhash = rpc_client
    .get_latest_blockhash_with_commitment(CommitmentConfig::processed())
    .await?;

// INCORRECT
let blockhash = rpc_client
    .get_latest_blockhash() // Defaults to finalized/confirmed
    .await?;
```

---

## 2. Jito Bundle Construction & Tipping

### Rule: Jito Tip Accounts and Placements
* **Do**: Randomly select one of the 8 official Jito tip accounts for each bundle to distribute load across block engine entrypoints.
* **Do**: Place the tip transfer instruction as the **absolute last instruction** in the **last transaction** of your bundle.
* **Do**: Query the Jito Tip API dynamically to get the current floor percentiles (e.g., p50, p75).
* **Avoid**: Never hardcode a single Jito tip account or a static tip amount.

```rust
// CORRECT
let tip_account: Pubkey = JITO_TIP_ACCOUNTS[rand::random::<usize>() % 8].parse().unwrap();
let tip_instruction = system_instruction::transfer(
    &payer_pubkey,
    &tip_account,
    dynamic_tip_lamports,
);
// Append tip_instruction to the final transaction in the bundle.
```

---

## 3. Compute Budget & Fees

### Rule: Strict Compute Unit Profiling
* **Do**: Always request a specific Compute Unit (CU) limit matching your transaction's actual consumption (plus a 15-20% safety buffer) using the `ComputeBudgetInstruction::set_compute_unit_limit` instruction.
* **Do**: For Jito bundles, rely primarily on the Jito tip for prioritization. Do not set high priority fees on the individual transactions in the bundle to avoid double-paying.
* **Avoid**: Never submit transactions without a CU limit, as they default to 200,000 CUs, which wastes execution queue space and increases transaction fees.

```rust
// CORRECT
let limit_ix = ComputeBudgetInstruction::set_compute_unit_limit(45_000);
let price_ix = ComputeBudgetInstruction::set_compute_unit_price(10_000); // minimal micro-lamports for bundles
```

---

## 4. Yellowstone gRPC Slot Streaming

### Rule: Robust Streaming & Backpressure
* **Do**: Use bounded channels (`tokio::sync::mpsc::channel` with a capacity of 100–1000) to pass gRPC slot updates to consumers. This prevents memory exhaustion (OOM) if the consumer task lags behind the 400ms Solana slot times.
* **Do**: Implement exponential backoff with jitter for gRPC reconnection logic.
* **Avoid**: Never block the gRPC stream receiving loop with heavy database or network operations. Delegate work to spawned tokio tasks.

```rust
// CORRECT
let (tx, mut rx) = tokio::sync::mpsc::channel::<SlotUpdate>(500);
tokio::spawn(async move {
    while let Some(update) = stream.next().await {
        if tx.try_send(update).is_err() {
            tracing::warn!("Consumer queue full, slot update dropped to prevent backpressure");
        }
    }
});
```

---

## 5. Thread-Safe Shared State

### Rule: Lock Scope Minimization
* **Do**: Use `tokio::sync::RwLock` for state shared across async tasks.
* **Do**: Keep lock guard lifetimes as short as possible. Use block scopes `{ ... }` or explicit drop statements to release locks before making `.await` calls.
* **Avoid**: Never hold a lock guard across an `.await` point unless using an async-compatible lock, and even then, minimize it to prevent deadlocks and congestion.

```rust
// CORRECT
let current_slot = {
    let state = app_state.read().await;
    state.current_slot
}; // Lock is dropped here, safe to call await next
```

---

## 6. Error Handling

### Rule: No Panic in Async Loops
* **Do**: Use the `thiserror` crate to define a clean, domain-specific error enum.
* **Do**: Handle all errors using `let-else` statements or pattern matching.
* **Avoid**: Never use `unwrap()`, `expect()`, or `panic!()` inside long-running background loops (gRPC receiver, WebSocket tracker, API router).

```rust
// CORRECT
let Ok(signature) = Signature::from_str(&sig_str) else {
    tracing::error!("Invalid signature string received: {sig_str}");
    return;
};
```
