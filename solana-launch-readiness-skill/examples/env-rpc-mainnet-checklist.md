# Environment, RPC, And Mainnet Checklist

## Environment Separation

- [ ] Local, devnet, testnet, and mainnet settings are separated.
- [ ] Public frontend variables are clearly marked.
- [ ] Secrets are never exposed through `NEXT_PUBLIC`, browser bundles, logs, or source maps.
- [ ] Mainnet configuration cannot be enabled accidentally by a stale `.env` file.
- [ ] Deployment target and cluster are visible in logs or release metadata without exposing secrets.

## RPC Setup

- [ ] RPC endpoints are cluster-specific.
- [ ] Rate limits and fallback behavior are understood.
- [ ] Client-side RPC usage does not expose private provider secrets.
- [ ] Backend RPC credentials, if any, are stored server-side only.
- [ ] RPC errors are handled without leaking raw sensitive payloads.

## Mainnet Readiness

- [ ] Program IDs and token mints are verified for mainnet.
- [ ] Treasury/admin authorities are documented and protected outside the app review flow.
- [ ] No deploy, mint, upgrade, transfer, or authority-change command runs automatically.
- [ ] Release checklist includes rollback or pause plan where applicable.
- [ ] Human approval is required before live mainnet deployment or fund-moving operations.

## Logging And Observability

- [ ] Logs avoid private keys, seed phrases, JWTs, API keys, wallet auth payloads, and personal data.
- [ ] Error reports are useful without exposing secrets.
- [ ] Transaction signatures and non-sensitive correlation IDs are enough for debugging.
- [ ] Monitoring covers RPC failures, transaction failure rates, and backend/API errors.
