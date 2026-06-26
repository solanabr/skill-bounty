# Autonomous Infra Operator

How to build an autonomous AI agent that monitors, decides, and acts on Solana transaction
infrastructure in real time. Patterns derived from Sentry's two-tier AI agent (`agent/src/index.ts`).

---

## 1. Two-Tier Reasoning Architecture

Never hardcode operational decisions. Use two independent reasoning layers:

```
┌─────────────────────────────────────────────────────────────────┐
│                    DECISION PIPELINE                            │
│                                                                 │
│  TIER 1: Local Rules Engine (always runs, deterministic)        │
│  ─────────────────────────────────────────────────────────      │
│  Input:  lifecycle_log.jsonl (last 10 runs)                     │
│          Jito tip floor API (live p75/p95)                      │
│          Solana RPC getSlot (current network position)          │
│  Output: action, tip, confidence, reason, observed_risk         │
│                         │                                       │
│                         ▼ (local decision as context)           │
│  TIER 2: Groq LLM Chain (enhances or overrides)                 │
│  ─────────────────────────────────────────────────────────      │
│  Model cascade: gpt-oss-120b → llama-3.3-70b → llama-3.1-8b    │
│  Hard constraints injected in system prompt                     │
│  Reasons independently — may agree or disagree                  │
│  Output: same contract as Tier 1                                │
│                         │                                       │
│                         ▼                                       │
│  FALLBACK: if all LLM calls fail → use Tier 1 (fallback: true) │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. State Ingestion

```typescript
function readLifecycleLog(): BundleRun[] {
    const logPath = process.env.LIFECYCLE_LOG_PATH
        ?? join(__dirname, "../../engine/lifecycle_log.jsonl");
    if (!existsSync(logPath)) return [];
    return readFileSync(logPath, "utf8")
        .split(/\r?\n/).filter(Boolean)
        .map(line => JSON.parse(line) as BundleRun)
        .sort((a, b) => b.run_number - a.run_number); // newest first
}

async function fetchTipFloor(): Promise<TipFloorEntry | null> {
    const resp = await fetch("https://bundles.jito.wtf/api/v1/bundles/tip_floor",
        { signal: AbortSignal.timeout(8000) });
    const json = await resp.json() as TipFloorEntry[];
    return json[0] ?? null;
}

async function fetchSlot(): Promise<number | null> {
    const resp = await fetch(process.env.SOLANA_RPC_URL!, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot",
            params: [{ commitment: "confirmed" }] }),
        signal: AbortSignal.timeout(8000),
    });
    return ((await resp.json()) as { result?: number }).result ?? null;
}
```

---

## 3. Metrics Computation

```typescript
function analyzeState(runs: BundleRun[], tipFloor: TipFloorEntry | null, slot: number | null) {
    const recentRuns = runs.slice(0, 10); // last 10 runs only
    const landedRuns = recentRuns.filter(r => r.status === "Landed");
    const failedRuns = recentRuns.filter(r => r.status === "Failed" || r.status === "Invalid");

    const landedRate = recentRuns.length ? landedRuns.length / recentRuns.length : 0;

    // Lifecycle health: average processed→confirmed delta (congestion signal)
    const lifecycleDeltas = recentRuns
        .filter(r => r.processed_at && r.confirmed_at)
        .map(r => new Date(r.confirmed_at!).getTime() - new Date(r.processed_at!).getTime());
    const avgDeltaMs = lifecycleDeltas.length
        ? Math.round(lifecycleDeltas.reduce((a, b) => a + b, 0) / lifecycleDeltas.length)
        : null;

    // Failure pattern analysis
    const failureTypes = failedRuns.map(r => r.failure_type).filter(Boolean) as string[];
    const hasRateLimits = failureTypes.some(t => t.includes("rate_limit"));
    const hasBlockhashExpiry = failureTypes.some(t => t.includes("blockhash") || t.includes("expired"));

    // Live tip floor (convert SOL to lamports)
    const p75Lamports = tipFloor
        ? Math.round(tipFloor.landed_tips_75th_percentile * 1_000_000_000) : 0;
    const p95Lamports = tipFloor
        ? Math.round(tipFloor.landed_tips_95th_percentile * 1_000_000_000) : 0;

    return { recentRuns, landedRate, avgDeltaMs, failureTypes,
             hasRateLimits, hasBlockhashExpiry, p75Lamports, p95Lamports,
             totalRuns: runs.length, slot };
}
```

---

## 4. Local Decision Rules Engine

```typescript
function makeLocalDecision(analysis: ReturnType<typeof analyzeState>): AgentDecision {
    const { landedRate, avgDeltaMs, failureTypes, hasRateLimits,
            hasBlockhashExpiry, p75Lamports, totalRuns } = analysis;

    // Base tip: p75 from Jito, clamped 30k–100k
    let tip = Math.min(Math.max(p75Lamports || 30_000, 30_000), 100_000);
    let action: "submit" | "hold" | "retry" = "submit";
    let confidence = 0.75;

    // RETRY: recent failures are recoverable (blockhash expiry, rate limits)
    if (landedRate < 0.5 && totalRuns >= 3 && (hasBlockhashExpiry || hasRateLimits)) {
        action = "retry";
        tip = Math.min(Math.round(tip * 1.3), 100_000); // +30% for retry premium
        confidence = 0.68;
    }
    // HOLD: sustained failure, systemic issue
    else if (landedRate < 0.3 && totalRuns >= 5) {
        action = "hold";
        confidence = 0.60;
    }
    // SUBMIT with congestion premium
    else if (avgDeltaMs !== null && avgDeltaMs > 15_000) {
        tip = Math.min(Math.round(tip * 1.2), 100_000); // +20% for congestion
        confidence = 0.70;
    }
    // SUBMIT healthy path
    else if (landedRate >= 0.9 && totalRuns >= 3) {
        confidence = 0.92;
    }

    return { action, recommended_tip_lamports: tip, confidence, ... };
}
```

**Decision rules summary:**

| Condition | Action | Tip Adjustment |
|---|---|---|
| `landedRate < 50%` AND recoverable failures AND `runs ≥ 3` | `retry` | +30% above p75 |
| `landedRate < 30%` AND `runs ≥ 5` | `hold` | N/A |
| `avgDeltaMs > 15,000ms` | `submit` | +20% above p75 |
| `landedRate ≥ 90%` AND `runs ≥ 3` | `submit` | Standard p75 |
| Default | `submit` | Standard p75 |

---

## 5. LLM Enhancement Layer

```typescript
async function makeGroqDecision(analysis, localDecision): Promise<AgentDecision | null> {
    const models = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"];

    const prompt = {
        task: "Autonomous Solana transaction agent. Analyze state and decide one action.",
        allowed_actions: ["submit", "hold", "retry"],
        output_contract: {
            action: "submit | hold | retry",
            recommended_tip_lamports: "integer",
            confidence: "0.0 to 1.0",
            reason: "one sentence",
            observed_risk: "one sentence",
        },
        // Hard constraints — injected as non-negotiable rules
        constraints: [
            "Never recommend a tip below the Jito p75 floor.",
            "If landed rate is above 80%, prefer submit.",
            "If recent failures include blockhash expiry, prefer retry.",
            "Only hold if in a sustained failure state.",
            "Tip must not exceed 150,000 lamports.",
        ],
        observed_state: {
            recent_landed_rate: analysis.landedRate,
            avg_processed_to_confirmed_ms: analysis.avgDeltaMs,
            recent_failure_types: analysis.failureTypes,
            jito_p75_lamports: analysis.p75Lamports,
            jito_p95_lamports: analysis.p95Lamports,
            total_runs: analysis.totalRuns,
            current_slot: analysis.slot,
            // Give LLM the local decision as context, NOT instruction
            local_agent_suggestion: {
                action: localDecision.action,
                tip: localDecision.recommended_tip_lamports,
                reason: localDecision.reason,
            },
        },
    };

    for (const model of models) {
        try {
            const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: "POST",
                headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
                body: JSON.stringify({
                    model, temperature: 0.1, max_tokens: 360,
                    messages: [
                        { role: "system", content: "Return only valid JSON matching the output_contract." },
                        { role: "user", content: JSON.stringify(prompt) },
                    ],
                }),
            });
            const json = await resp.json();
            const decision = JSON.parse(json.choices[0].message.content);

            // Validate and clamp tip bounds
            decision.recommended_tip_lamports = Math.min(
                Math.max(decision.recommended_tip_lamports ?? 30_000, 30_000), 150_000);

            return { ...decision, model, fallback: false };
        } catch {
            continue; // try next model
        }
    }
    return null; // all models failed → use local decision with fallback: true
}
```

---

## 6. Decision Output Contract

Every decision — local or LLM — is written to `agent_decisions.jsonl`:

```typescript
type AgentDecision = {
    id: string;                         // UUID v4
    created_at: string;                 // ISO-8601
    model: string;                      // "local-reasoning-engine" | Groq model ID
    fallback: boolean;                  // true if Groq was unavailable
    action: "submit" | "hold" | "retry";
    recommended_tip_lamports: number;  // 30,000 ≤ x ≤ 150,000
    confidence: number;                 // 0.0 – 1.0
    reason: string;                     // one sentence, human-readable
    observed_risk: string;              // one sentence risk assessment
};
```

**Example output:**
```json
{
    "id": "a3f2c1d8-7e4b-4a2f-b9c3-1d2e3f4a5b6c",
    "created_at": "2025-06-19T10:30:05.421Z",
    "model": "llama-3.3-70b-versatile",
    "fallback": false,
    "action": "submit",
    "recommended_tip_lamports": 47250,
    "confidence": 0.92,
    "reason": "Strong 90% landing rate across 10 runs. Jito p75 is 45000 lamports, adjusted to 47250 for margin.",
    "observed_risk": "No unusual risk. Processed→confirmed averaging 620ms, well within healthy range."
}
```

---

## 7. Daemon Mode

```typescript
const DAEMON = process.env.DAEMON === "true";
const DAEMON_INTERVAL = parseInt(process.env.DAEMON_INTERVAL ?? "10000"); // 10s default

if (DAEMON) {
    while (true) {
        await runDecisionCycle();
        await new Promise(r => setTimeout(r, DAEMON_INTERVAL));
    }
} else {
    // Single-shot (for CLI / one-off analysis)
    await runDecisionCycle();
}
```

In Docker Compose, run with `DAEMON=true` and `DAEMON_INTERVAL=10000`.
In CI / pre-submit analysis, run single-shot without env vars.

---

## 8. Incident Report Generation

Generate structured incident reports from `agent_decisions.jsonl`:

```typescript
function generateIncidentReport(decisions: AgentDecision[], runs: BundleRun[]): string {
    const holdDecisions = decisions.filter(d => d.action === "hold");
    const retryDecisions = decisions.filter(d => d.action === "retry");
    const landedRate = runs.filter(r => r.status === "Landed").length / runs.length;

    const lines = [
        `# Sentry Incident Report — ${new Date().toISOString()}`,
        ``,
        `## Summary`,
        `- Total runs: ${runs.length}`,
        `- Landed rate: ${Math.round(landedRate * 100)}%`,
        `- Hold decisions: ${holdDecisions.length}`,
        `- Retry decisions: ${retryDecisions.length}`,
        ``,
        `## Hold Events`,
        ...holdDecisions.map(d =>
            `- ${d.created_at}: ${d.reason} (risk: ${d.observed_risk})`),
        ``,
        `## Failure Breakdown`,
        ...runs.filter(r => r.failure_type).map(r =>
            `- Run #${r.run_number}: ${r.failure_type} at ${r.failure_stage} → ${r.recovery}`),
    ];
    return lines.join("\n");
}
```

---

## 9. RPC Health Monitoring

Check RPC responsiveness before relying on it for lifecycle tracking:

```typescript
async function checkRPCHealth(rpcUrl: string): Promise<{
    healthy: boolean; latencyMs: number; slot: number | null
}> {
    const start = Date.now();
    try {
        const resp = await fetch(rpcUrl, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot",
                params: [{ commitment: "confirmed" }] }),
            signal: AbortSignal.timeout(5000),
        });
        const json = await resp.json() as { result?: number };
        return { healthy: true, latencyMs: Date.now() - start, slot: json.result ?? null };
    } catch {
        return { healthy: false, latencyMs: Date.now() - start, slot: null };
    }
}

// If primary RPC is unhealthy, switch to fallback
const health = await checkRPCHealth(primaryRpcUrl);
const rpcUrl = health.healthy ? primaryRpcUrl : fallbackRpcUrl;
```

**Health thresholds:**
- `< 200ms` — Excellent
- `200–500ms` — Normal
- `500–1000ms` — Degraded (consider fallback)
- `> 1000ms` or error — Unhealthy (trigger failover)

---

## 10. Tip Safety Bounds (Both Tiers)

| Parameter | Local Engine | LLM Path |
|---|---|---|
| Minimum tip | 30,000 lamports | 30,000 lamports |
| Maximum tip | 100,000 lamports | 150,000 lamports |
| Base reference | Jito p75 floor | Jito p75 floor |
| Congestion premium | +20% | LLM decides |
| Retry premium | +30% | LLM decides |

The LLM cap is higher (150k) because it has access to additional context (failure history,
p95 data, risk assessment) that justifies occasional higher tips during severe congestion.
All values are clamped in code, not trusted from LLM output directly.
