# x402-payment-skill

**Production-grade x402 payment skill for Solana agents.**

The [x402 protocol](https://x402.org) defines a standard for HTTP 402 Payment Required —
a machine-readable handshake that lets autonomous agents pay for API access on-chain.
This skill gives any Solana agent the complete x402 lifecycle:

```
Agent Intent → Policy Gate → Human Approval → Solana Settlement → TX Confirm → Proof Bundle
```

No payment skill like this exists in the Solana AI Kit today. This fills the gap.

---

## The Problem

Solana agents that need to access paid APIs have no standard way to:
1. Detect and parse an HTTP 402 response
2. Validate the payment against a policy (budget, allowlist, risk)
3. Get human approval before real funds move
4. Settle on-chain with idempotency and retry
5. Confirm the transaction and produce an auditable proof receipt

Without this, agents either skip paid APIs entirely or implement ad-hoc, unsafe payment
logic with no policy controls or audit trail.

---

## What This Skill Does

- **Parses HTTP 402** responses and extracts payment requirements
- **Policy gates** — blocks if budget exceeded, recipient not allowlisted, or policy says BLOCK
- **Human approval** — hard HITL gate before any real settlement (not bypassable)
- **Idempotent settlement** — one key per payment, duplicate-safe
- **RPC reliability** — Helius primary, public RPC fallback, timeout + retry
- **Proof bundle** — SHA-256 hash chain: intent → policy → receipt → tx → dossier
- **Degraded mode** — never claims success on RPC or confirmation failure

---

## Install

```bash
git clone https://github.com/DGuedz/x402-payment-skill
cd x402-payment-skill
bash install.sh          # copies the skill into ~/.claude/skills (or $SOLANA_AI_KIT_PATH)
```

Verify it works — runs the full lifecycle in dry_run, moves no funds, needs no infra:

```bash
npm test                  # smoke: lifecycle + proof bundle + telemetry assertions
node bin/x402-run.mjs      # run the driver directly
```

---

## Usage

This skill is **executable**, not just documentation. `bin/x402-run.mjs` runs the real
lifecycle and emits an auditable proof bundle plus telemetry (`logs/x402_telemetry.jsonl`).

### Dry run (safe, no funds move — default)

```bash
node bin/x402-run.mjs
# intent -> policy -> proof -> x402 (rehearsal) -> proof bundle -> PASS
```

### Real settlement (guarded)

```bash
export API_GATEWAY_URL=...           # x402 settlement gateway
export X402_RECIPIENT_WALLET=...     # allowlisted recipient
export X402_HUMAN_APPROVAL_TOKEN=... # hard HITL gate — refuses to move funds without it
node bin/x402-run.mjs --real
```

Without the approval token, `--real` **blocks** (exit 4) before any funds move.
Over budget or missing recipient **blocks** at the policy gate (exit 3).

---

## Skill Structure

```
x402-payment-skill/
├── bin/
│   └── x402-run.mjs                ← executable lifecycle driver (dry_run + --real)
├── lib/
│   └── telemetry.mjs               ← self-contained, fail-safe event emitter
├── test/
│   └── smoke.sh                    ← runs lifecycle, asserts bundle + telemetry
├── skill/
│   ├── SKILL.md                    ← entry point, progressive routing
│   └── docs/
│       ├── x402-overview.md        ← what x402 is and when to use it
│       ├── payment-flow.md         ← step-by-step implementation
│       ├── policy-gates.md         ← all gates, reason codes, blocking rules
│       ├── proof-bundle.md         ← receipt schema and hash chain
│       ├── rpc-reliability.md      ← retry, fallback, health reporting
│       └── human-approval.md       ← HITL gate design and schema
├── agents/
│   └── x402-payment-agent.md       ← agent prompt with rules and workflow
├── examples/
│   └── dry-run.md                  ← example prompt + expected output
├── README.md
└── LICENSE                         ← MIT
```

Progressive loading: the agent loads only the docs it needs for the current task.
Full context is ~3,000 tokens. Each doc is 300–600 tokens.

---

## Environment Variables

```bash
HELIUS_RPC_URL=https://rpc.helius.xyz/?api-key=<your-key>  # optional, improves reliability
```

Without `HELIUS_RPC_URL`, the skill falls back to the public Solana RPC.

---

## Security Properties

| Property | Status |
|---|---|
| Human approval required for real settlement | ✅ Hard gate, not bypassable |
| No private key exposure in output | ✅ Enforced by blocking rules |
| Idempotency | ✅ SHA-256 keyed, duplicate-safe |
| Degraded mode on RPC failure | ✅ Never claims false success |
| Policy gate before execution | ✅ Budget, allowlist, risk |
| Proof receipt after settlement | ✅ Hash-linked, verifiable |

---

## Built By

[MIND Protocol](https://github.com/DGuedz/MIND) — the A2A settlement rail for Solana agents.

---

## License

MIT — free to use, modify, and submit as PR to the Solana AI Kit.
