# Solana Transaction Preflight Skill

An AI-agent skill for reviewing Solana transaction plans before mainnet signing or broadcast.

It helps agents produce practical preflight reviews covering:

- simulation status, logs, and account diffs
- signer and writable-account expectations
- address lookup table and account creation assumptions
- compute budget and priority fee settings
- slippage, blockhash freshness, retry windows, and abort criteria
- founder- or operator-facing go/no-go reports

## Why This Exists

Solana transactions often fail or do the wrong thing for operational reasons: stale blockhashes, omitted associated token accounts, unexpected writable accounts, under-budgeted compute, missing priority fees, unreviewed simulation logs, or vague retry rules during fast-moving liquidity events. This skill gives agents a repeatable pre-sign review path without ever handling keys.

## Install

Copy this repository into a Codex skill root, or run:

```bash
./scripts/install.sh "$HOME/.codex/skills"
```

Then ask Codex to use `solana-transaction-preflight-skill` when reviewing a transaction plan, simulation output, or mainnet execution checklist.

For the Solana AI Kit bounty, the canonical kit-ready skill lives in `skill/`.

## Example

```bash
python scripts/transaction_preflight_check.py --plan example-transaction-plan.json
```

The script emits a markdown risk register. Codex then combines the register with the focused references to write a pre-sign report.

## Primary Sources

- Solana transaction fees: https://solana.com/docs/core/fees
- Solana transactions: https://solana.com/docs/core/transactions
- Solana RPC simulateTransaction: https://solana.com/docs/rpc/http/simulatetransaction
- Address Lookup Tables: https://solana.com/docs/advanced/lookup-tables
- Associated Token Account docs: https://spl.solana.com/associated-token-account

## Bounty Fit

This is a production-oriented Solana skill focused on a recurring agent workflow: reviewing transactions before irreversible execution. It complements general Solana development skills and the token launch safety skill by focusing specifically on transaction-level readiness.

See `SUBMISSION.md` for the bounty questionnaire draft.

## License

MIT
