# AI-Powered Transaction Recovery

## Overview

When a Solana transaction or Jito bundle fails, an AI agent can diagnose the failure and recommend a recovery action. This pattern uses structured LLM output (JSON schema enforcement) to get deterministic, actionable decisions from the AI.

## Recovery actions

| Action | When to use | What it does |
|--------|------------|--------------|
| `retry_with_higher_tip` | Bundle landed but was outbid | Resubmit with increased tip (p75 → p95) |
| `retry_with_fresh_blockhash` | Blockhash expired | Rebuild transaction with new blockhash |
| `retry_with_both` | Expired AND outbid | Fresh blockhash + higher tip |
| `abandon` | Too many retries or opportunity window closed | Stop retrying |
| `wait_and_retry` | Leader skip or temporary congestion | Wait for next favorable leader slot |

## System prompt design

The system prompt defines the agent's role, available context, and required output format. Key principles:
- Be explicit about available data points
- Enumerate all possible actions
- Enforce JSON output schema
- Request reasoning alongside the decision

```rust
const SYSTEM_PROMPT: &str = r#"You are an autonomous Solana transaction infrastructure agent.
Your role is to diagnose transaction failures and decide on recovery actions.

Context provided for each failed transaction:
- Error type and message
- Current slot vs. target slot (slot delta)
- Current Jito tip floor percentiles (p25, p50, p75, p95, p99 in SOL)
- Previous tip used and compute unit price
- Number of retries already attempted
- Transaction payload type

Available actions:
1. "retry_with_higher_tip" - Resubmit with an increased tip
2. "retry_with_fresh_blockhash" - Rebuild with a new recent blockhash
3. "retry_with_both" - Fresh blockhash AND higher tip
4. "abandon" - Stop retrying
5. "wait_and_retry" - Wait for a more favorable leader slot window

Respond with valid JSON:
{
  "diagnosis": "Brief description of what went wrong",
  "reasoning": "Step-by-step reasoning for the chosen action",
  "action": "one of the 5 actions above",
  "new_tip_sol": 0.00005,
  "new_cu_price_micro": 1000
}

Be concise. Reference specific data points from the context."#;
```

## Context serialization

Serialize all relevant transaction and network state into a structured context object for the LLM:

```rust
#[derive(Debug, Serialize)]
struct AgentContext {
    error_type: String,
    error_message: String,
    slot_delta: i64,          // current_slot - target_slot
    current_slot: u64,
    target_slot: u64,
    previous_tip_sol: f64,
    previous_cu_price_micro: u64,
    retry_count: u32,
    payload_type: String,
    // Current network tip competition
    tip_floor_p25: f64,
    tip_floor_p50: f64,
    tip_floor_p75: f64,
    tip_floor_p95: f64,
    tip_floor_p99: f64,
}
```

## Making the AI call (Gemini example)

```rust
async fn get_ai_decision(
    state: &AppState,
    tx: &TxTracker,
    api_key: &str,
) -> Result<AiDecision, String> {
    let tips = state.get_tip_percentiles();
    let grpc = state.get_grpc_stats();

    let context = AgentContext {
        error_type: tx.error_reason.clone().unwrap_or("Unknown".into()),
        error_message: tx.logs.last().map(|l| l.message.clone()).unwrap_or_default(),
        slot_delta: grpc.last_slot_received as i64 - tx.slot_target as i64,
        current_slot: grpc.last_slot_received,
        target_slot: tx.slot_target,
        previous_tip_sol: tx.tip_sol,
        previous_cu_price_micro: tx.cu_price_micro,
        retry_count: tx.retries,
        payload_type: tx.payload_type.clone(),
        tip_floor_p25: tips.p25,
        tip_floor_p50: tips.p50,
        tip_floor_p75: tips.p75,
        tip_floor_p95: tips.p95,
        tip_floor_p99: tips.p99,
    };

    let context_json = serde_json::to_string_pretty(&context)?;

    let payload = serde_json::json!({
        "contents": [{
            "role": "user",
            "parts": [{"text": format!("{}\n\nAnalyze this failed transaction:\n{}", SYSTEM_PROMPT, context_json)}]
        }],
        "generationConfig": {
            "temperature": 0.3,            // low temp for deterministic decisions
            "maxOutputTokens": 512,
            "responseMimeType": "application/json"  // enforce JSON output
        }
    });

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={}",
        api_key
    );

    let response: serde_json::Value = reqwest::Client::new()
        .post(&url)
        .json(&payload)
        .send().await?
        .json().await?;

    let text = response["candidates"][0]["content"]["parts"][0]["text"]
        .as_str()
        .ok_or("No text in response")?;

    let agent_response: AgentResponse = serde_json::from_str(text)?;

    Ok(AiDecision {
        id: format!("ai_{}", Utc::now().timestamp_millis()),
        tx_id: tx.id.clone(),
        timestamp: Utc::now(),
        diagnosis: agent_response.diagnosis,
        reasoning: agent_response.reasoning,
        recommended_action: agent_response.action,
        adjusted_tip_sol: agent_response.new_tip_sol,
        adjusted_cu_price_micro: agent_response.new_cu_price_micro,
        status: "Pending".to_string(),
    })
}
```

## Decision data model

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiDecision {
    pub id: String,
    pub tx_id: String,
    pub timestamp: DateTime<Utc>,
    pub diagnosis: String,
    pub reasoning: String,
    pub recommended_action: String,
    pub adjusted_tip_sol: f64,
    pub adjusted_cu_price_micro: u64,
    pub status: String,  // "Pending" | "Applied" | "Ignored" | "Failed"
}
```

## Applying the recovery

After getting the AI decision, execute the recommended action:

```rust
async fn apply_recovery(state: &AppState, decision: &AiDecision, tx: &TxTracker) {
    match decision.recommended_action.as_str() {
        "retry_with_higher_tip" => {
            // Resubmit the same transaction with higher tip
            state.apply_tx_params(&tx.id, decision.adjusted_tip_sol, decision.adjusted_cu_price_micro);
            let bundle = rebuild_bundle_same_blockhash(tx, decision);
            submit_bundle(&jito_url, &bundle).await;
        }
        "retry_with_fresh_blockhash" => {
            // Fetch new blockhash, rebuild, resubmit
            let (hash, lvbh) = fetch_latest_blockhash(&rpc_url).await?;
            state.set_tx_blockhash_meta(&tx.id, lvbh);
            let bundle = rebuild_bundle(tx, hash, tx.tip_sol);
            submit_bundle(&jito_url, &bundle).await;
        }
        "retry_with_both" => {
            // Fresh blockhash + higher tip
            let (hash, lvbh) = fetch_latest_blockhash(&rpc_url).await?;
            state.set_tx_blockhash_meta(&tx.id, lvbh);
            state.apply_tx_params(&tx.id, decision.adjusted_tip_sol, decision.adjusted_cu_price_micro);
            let bundle = rebuild_bundle(tx, hash, decision.adjusted_tip_sol);
            submit_bundle(&jito_url, &bundle).await;
        }
        "wait_and_retry" => {
            tokio::time::sleep(Duration::from_secs(5)).await;
            // Then retry with fresh blockhash
        }
        "abandon" => {
            state.update_tx_status(&tx.id, TxStatus::Failed, None,
                Some("AI agent decided to abandon".into()), None);
        }
        _ => {}
    }
    state.increment_tx_retry(&tx.id);
}
```

## Audit trail

Log every AI decision for post-mortem analysis:

```rust
// Store decisions in a bounded deque for the dashboard
state.add_ai_decision(decision.clone());
info!("🤖 AI Decision for tx {}: action={}, tip={:.6} SOL",
    tx.id, decision.recommended_action, decision.adjusted_tip_sol);
```

## Adapting to other LLMs

The pattern works with any LLM that supports structured output:

| LLM | JSON enforcement | Endpoint |
|-----|-----------------|----------|
| **Gemini** | `responseMimeType: "application/json"` | `generativelanguage.googleapis.com` |
| **OpenAI** | `response_format: { type: "json_object" }` | `api.openai.com` |
| **Claude** | Tool use with schema | `api.anthropic.com` |

Key parameters for deterministic recovery decisions:
- **Temperature**: 0.2–0.3 (low for consistency)
- **Max tokens**: 512 (decisions should be concise)
- **System prompt**: Always include the action enumeration and JSON schema
