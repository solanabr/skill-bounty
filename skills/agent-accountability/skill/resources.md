# Resources

Verified links and pinned versions (checked 2026-06-30; refreshed against npm registry 2026-06-30).

## Core skill (delegate to this)
- solana-dev-skill — https://github.com/solana-foundation/solana-dev-skill (installed as sibling `solana-dev` by the installers)
- Solana AI Kit — https://github.com/solanabr/solana-ai-kit

## SDKs (pinned)
| Package | Version | Notes |
|---------|---------|-------|
| `@solana/kit` | 6.10.0 | client SDK; Node ≥ 20.18.0; latest compatible with `@solana-program/memo` 0.11.2 (`@solana/kit` 7.0.0 is published, but Memo still peers on `^6.4.0`) |
| `@solana-program/memo` | 0.11.2 | `MEMO_PROGRAM_ADDRESS`, `getAddMemoInstruction` |
| `@modelcontextprotocol/sdk` | 1.29.0 | MCP read-path server |
| `typescript` | 6.0.3 | strict compile check |
| `vitest` | 4.1.9 | test runner |

## SPL Memo
- Docs (program id `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) — https://www.solana-program.com/docs/memo
- Rust crate — https://crates.io/crates/spl-memo

## Jupiter Predict (calibration ground truth)
- Docs — https://developers.jup.ag/docs/prediction
- Base URL `https://api.jup.ag/prediction/v1`; `x-api-key`; **US/SK IPs blocked**
- Price micro-USD (1,000,000 = $1.00); `result ∈ {null, yes, no}`

## Concepts
- Brier score — proper scoring rule for probabilistic forecasts (calibration)
- Sharpe ratio — risk-adjusted return (used here per-bet, as a track-record proxy)

## Adjacent (not the same thing — see integrations.md)
- SAID Protocol — https://www.saidprotocol.com (agent identity + reputation)
- Solana Agent Registry — https://solana.com/agent-registry (identity/reputation trust layer)
- x402-solana — https://www.npmjs.com/package/x402-solana (Solana x402 facilitator, v2.0.4; supported by src/x402-server.ts and installed only by users who run that optional server)
