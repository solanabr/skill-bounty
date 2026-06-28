---
name: solana-transaction-preflight-skill
description: Guide agents through Solana transaction preflight reviews before mainnet execution. Use when Codex is asked to review, simulate, or prepare a Solana transaction plan, inspect signer and writable-account risk, check compute budget and priority fee settings, validate slippage and token-account assumptions, or produce a go/no-go report before sending a transaction.
---

# Solana Transaction Preflight

Use this skill when a user wants an agent to review a Solana transaction plan before mainnet execution. The skill focuses on catching operational mistakes before a wallet signs: missing simulation evidence, unexpected signers, unsafe writable accounts, compute budget gaps, stale blockhash risk, weak slippage controls, and unclear rollback plans.

## Safety Rules

- Never request, store, infer, or handle private keys, seed phrases, raw keypair files, or wallet-export material.
- Do not send, sign, or broadcast transactions unless the user explicitly asks for that exact action and provides a safe signing path outside the model.
- Prefer read-only RPC inspection, local plan review, devnet rehearsal, and wallet simulation before any mainnet write.
- Treat simulation success as necessary but not sufficient. State changes can still fail because of blockhash expiry, account contention, liquidity movement, or program upgrades.
- Avoid investment, legal, or tax advice. Frame price, MEV, and liquidity concerns as execution risks.

## Workflow

1. Capture context:
   - cluster, wallet role, transaction purpose, target programs, expected token/SOL movement
   - serialized transaction or transaction plan JSON, if available
   - signers, writable accounts, lookup tables, compute budget, priority fee, slippage, blockhash lifetime
   - simulation logs, expected account diffs, rollback or retry plan

2. Choose references:
   - Simulation and logs: read `references/simulation-and-logs.md`.
   - Signer, writable account, and custody risk: read `references/signer-and-account-safety.md`.
   - Compute budget, priority fee, slippage, and execution readiness: read `references/mainnet-execution-readiness.md`.

3. If the user provides structured transaction-plan JSON, run:

```bash
python scripts/transaction_preflight_check.py --plan path/to/transaction-plan.json
```

Use the generated markdown risk register as evidence, then add human reasoning.

4. Produce the review:
   - verdict: `Ready`, `Ready with caveats`, or `Not ready`
   - risk register: severity, area, finding, evidence, recommended action
   - pre-sign checklist
   - retry/abort criteria and owner handoff

## Plan Shape

The checker accepts JSON like:

```json
{
  "cluster": "mainnet-beta",
  "purpose": "add Orca liquidity",
  "simulation": {
    "performed": true,
    "slot": 341234567,
    "err": null,
    "logs_reviewed": true,
    "account_diffs_reviewed": true
  },
  "signers": {
    "expected": ["treasury-multisig"],
    "unexpected_allowed": false,
    "hardware_or_multisig": true
  },
  "accounts": {
    "writable_count": 8,
    "new_token_accounts": ["base_ata", "quote_ata"],
    "lookup_tables": ["pool-lut"]
  },
  "compute": {
    "unit_limit": 300000,
    "unit_price_micro_lamports": 10000,
    "simulation_units_consumed": 185000
  },
  "execution": {
    "max_slippage_bps": 50,
    "blockhash_age_seconds": 20,
    "retry_window_seconds": 60,
    "abort_conditions": ["simulation error", "price moves beyond 50 bps"]
  }
}
```

## Output Standard

Keep the output practical and evidence-bound. If the user only has an intent, produce a preflight checklist. If they provide a transaction plan or simulation output, produce a concrete go/no-go report with exact missing evidence.
