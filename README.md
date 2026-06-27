# skill-bounty submissions

| Skill | Author | What it does |
|-------|--------|--------------|
| [agent-tx-safety-skill](skills/agent-tx-safety-skill) | [@Jarasak7-code](https://github.com/Jarasak7-code) | The first Claude skill that teaches an AI coding agent to write **safe Solana transaction-submission code** — idempotent against the agent's own retries (no re-broadcast double-spends), correct on blockhash-expiry confirmation, and crash-recoverable. Covers the client-side send/confirm/recover lifecycle that program-security skills (safe-solana-builder) and runtime executors (solana-agent-kit) leave to the developer. Includes a **runnable reviewer demo** (`npm test` catches a real double-spend). |
