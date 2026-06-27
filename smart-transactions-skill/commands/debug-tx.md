# Debug Failed Transaction

This command guides the agent through diagnosing and fixing a failed Solana transaction or Jito bundle. It leverages RPC inspection, slot deltas, and AI-driven analysis to recommend the exact recovery path.

## When to use

Use this command when the user says:
- "why did my transaction fail?"
- "debug transaction <signature>"
- "why was my Jito bundle dropped?"
- "fix blockhash expired error"

---

## Debugging Workflow

When a signature or error is provided, perform the following structured investigation:

```mermaid
graph TD
    A[Start Debugging] --> B{Signature provided?}
    B -- Yes --> C[Fetch Tx Status via RPC]
    B -- No --> D[Analyze Raw Error String]
    C --> E{Transaction found on-chain?}
    E -- Yes --> F[Check for execution error / revert]
    E -- No --> G[Check Slot Delta / Expiry]
    F --> H[Extract Simulation/Log Errors]
    G --> I[Check Jito Block Engine Status]
    H --> J[Run AI Failure Diagnosis]
    I --> J
    D --> J
    J --> K[Generate Recovery Action]
```

---

## Execution Steps

### Step 1: Gather Context

1. **Transaction Details**: If a signature is provided, query the RPC node using `getTransaction` (with max-supported transaction version) or `getSignatureStatuses`.
2. **Timing Context**:
   - What slot was the transaction signed/submitted at?
   - What is the current slot?
   - Calculate the slot delta ($CurrentSlot - SubmissionSlot$).
3. **Jito Context** (if applicable):
   - Was a Jito tip included?
   - Was the tip above or below the p50/p75 floor at that slot?
   - Was the leader at that slot a Jito-enabled leader?

### Step 2: Classify the Failure

Match the gathered details against common Solana failure modes:

| Failure Mode | Indicators | Root Cause |
|---|---|---|
| **Blockhash Expired** | Slot delta > 151, signature not found on-chain. | Tx stayed in mempool or Jito queue too long without being processed. |
| **Dropped Bundle** | Tip paid but signature not found, slot delta < 150, leader skipped or bundle outbid. | Jito leader skipped their slot, or another bundle paid a higher tip for the same state write lock. |
| **Execution Revert** | RPC returns `err: InstructionError(X, Y)`. | Program logic reverted (e.g., slippage exceeded, insufficient funds). |
| **Simulation Failure** | Pre-flight check fails with custom program error. | Account state changed, or compute budget was exceeded during simulation. |
| **Insufficient Tip** | Jito API logs tip below floor, bundle dropped. | Dynamic tip calculation didn't account for sudden congestion spike. |

### Step 3: Run AI Failure Diagnosis

Using the structured prompt pattern from `skill/ai-recovery.md`, format the context as JSON and run the diagnosis:

```json
{
  "signature": "3yZ...abc",
  "error_type": "BlockhashExpired",
  "slot_submitted": 284091000,
  "slot_diagnosed": 284091200,
  "slot_delta": 200,
  "tip_paid_lamports": 100000,
  "tip_floor_p75": 250000,
  "simulation_logs": []
}
```

### Step 4: Recommend Recovery Actions

Provide the user or executing agent with a concrete, actionable remedy:

- **If Blockhash Expired**: Re-sign the transaction with a fresh `processed` blockhash. Do not reuse the old blockhash.
- **If Outbid / Insufficient Tip**: Increase Jito tip by $1.5\times$ or match the current p90 tip floor. Resubmit.
- **If Leader Skipped**: Re-submit immediately with the same blockhash if slot delta < 50; otherwise, refresh blockhash.
- **If Instruction Error**: Inspect program logs, print decoded instructions, and adjust transaction parameters (e.g., increase slippage tolerance, verify account inputs).
