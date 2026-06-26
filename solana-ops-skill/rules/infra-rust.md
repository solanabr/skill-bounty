# Solana Transaction Infrastructure Rules (Rust)

These rules apply automatically when working on Solana transaction and infrastructure code.
Load from: `~/.claude/skills/solana-agent/rules/infra-rust.md`

---

## Blockhash Rules

- **Never** use `Hash::default()` as a real blockhash — it is the zero hash and will fail immediately.
- **Never** fetch blockhash at `Finalized` commitment for time-sensitive transactions. Finalized is ~32 slots old, wasting 20% of the 150-slot validity window.
- **Always** use `get_latest_blockhash()` at `Confirmed` (the Solana SDK default) for submissions.
- **Always** fetch a **second** blockhash for the final transaction. Use one for simulation, one for submission — they share no validity window.
- **Always** refetch a fresh blockhash on every retry. Never reuse the same blockhash on a retry.

```rust
// Correct
let sim_blockhash = rpc_client.get_latest_blockhash()?;         // sim
let submit_blockhash = rpc_client.get_latest_blockhash()?;      // submission (fresh)

// Wrong
let blockhash = rpc_client.get_latest_blockhash_with_commitment(
    CommitmentConfig::finalized()                               // too old
)?;
let same_blockhash_on_retry = blockhash;                        // expired on retry
```

---

## Jito Tip Rules

- **Never** hardcode a tip value. Always fetch `https://bundles.jito.wtf/api/v1/bundles/tip_floor` first.
- **Always** use `landed_tips_75th_percentile` as the base (competitive without overpaying).
- **Always** clamp: minimum `30_000` lamports (Jito floor), maximum `100_000` in automation (budget safety).
- **Always** randomize tip account selection from the live `getTipAccounts` response.
- **Always** fall back to the 8 hardcoded tip accounts if `getTipAccounts` returns empty.

```rust
// Correct
let tip = (p75_sol * 1_000_000_000.0) as u64;
let tip = tip.max(30_000).min(100_000);

// Wrong
let tip: u64 = 5_000;          // may be below Jito floor → rejection
let tip: u64 = 1_000_000;      // wasteful overpay
```

---

## Transaction Construction Rules

- **Always** put the memo instruction **before** the tip transfer instruction.
- **Always** simulate with `simulate_transaction` before submitting to Jito.
- A `simulate_transaction` returning `Ok(result)` with `result.value.err.is_some()` is a **hard failure** — abort, classify, and return. Do not submit.
- A `simulate_transaction` returning `Err(rpc_error)` is a **transient RPC issue** — log a warning and continue.
- **Always** capture the `x-bundle-id` response header immediately. It disappears when you consume the response body.

```rust
//  Correct
match rpc_client.simulate_transaction(&sim_tx) {
    Ok(result) if result.value.err.is_some() => {
        // Hard abort — instruction failed
        return Err(anyhow!("Simulation failed: {:?}", result.value.err));
    }
    Err(rpc_err) => {
        // Soft warning — RPC issue, not instruction failure
        warn!("Simulation RPC error (proceeding): {}", rpc_err);
    }
    Ok(_) => { /* simulation passed */ }
}
```

---

## Retry Rules

- **Always** use exponential backoff for Jito rate limiting (HTTP 429, JSON-RPC `-32097`).
- Backoff schedule: `2s, 4s, 6s, 8s` (four attempts maximum).
- **Never** retry on genuine Jito rejections (non-rate-limit error codes). Classify immediately.
- **Always** log each retry attempt with attempt number and backoff delay.

```rust
for attempt in 1..=4 {
    // on 429 or -32097:
    let delay = 2 * attempt as u64;
    tokio::time::sleep(Duration::from_secs(delay)).await;
}
```

---

## Yellowstone Stream Rules

- **Never** use the Yellowstone gRPC stream for slot polling. Use RPC `getSlot` at 400ms intervals instead.
- **Always** open the gRPC stream **before** submitting the transaction. Use an `oneshot::Sender` ready signal.
- **Always** handle `UpdateOneof::Ping` with a pong response to keep the stream alive.
- **Always** wrap stream watches in a timeout (`tokio::time::timeout`). Default: 25 seconds.
- **Always** tag the confirmation source: `"yellowstone_stream"` or `"rpc_polling_fallback"`.
- **Never** share one gRPC stream between slot monitoring and transaction confirmation.

```rust
// Correct: dedicated gRPC stream, slot via RPC
let (ready_tx, ready_rx) = oneshot::channel::<()>();
let watch = tokio::spawn(watch_transaction_status_with_ready(..., ready_tx));
ready_rx.await?;            // wait for stream open
let run = submit_bundle().await?;  // THEN submit
let result = watch.await?;

// Wrong: slot subscription and tx watch sharing the same stream
let slot_stream = subscribe_slots(&mut client).await?; // uses the one stream
let tx_stream = subscribe_tx(&mut client).await?;      // fails — limit exceeded
```

---

## Lifecycle Logging Rules

- **Always** write JSONL — one `BundleRun` per line, newline-terminated.
- **Always** dual-write: engine-local path AND project-level `logs/` path.
- **Always** call `classify_failure(type, stage, recovery)` on every non-landed run.
- **Never** leave `failure_type`, `failure_stage`, or `recovery` as `None` on a failed run.
- Use `LIFECYCLE_LOG_PATH` and `LOGS_DIR` env vars for path configuration. Never hardcode paths.

```rust
// Correct
run.classify_failure("blockhash_expired", "pre_submission",
    "Fetch a fresh blockhash at Confirmed commitment and resubmit");

// Wrong
run.error_reason = Some("failed".into()); // no type, no stage, no recovery
```

---

## AI Agent Rules (TypeScript)

- **Never** hardcode an operational decision (submit/hold/retry). Always compute from observed state.
- **Always** run the local rules engine first. Use LLM as enhancement, not replacement.
- **Always** clamp LLM tip output: `Math.min(Math.max(llm_tip, 30_000), 150_000)`.
- **Never** trust LLM output directly — always validate and clamp before using.
- **Always** set `fallback: true` in the decision record when using the local engine due to LLM failure.
- Use `AbortSignal.timeout(8000)` on all external HTTP calls (tip floor, slot, Groq API).

```typescript
// Correct
const tip = Math.min(Math.max(decision.recommended_tip_lamports ?? 30_000, 30_000), 150_000);

// Wrong
const tip = decision.recommended_tip_lamports; // unvalidated LLM output
```
