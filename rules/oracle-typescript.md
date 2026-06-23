---
name: oracle-typescript
description: Oracle-safety rules for TypeScript clients/keepers that fetch, post, or display oracle prices. Activates when reading client code that touches a price oracle.
globs:
  - "app/**/*.ts"
  - "app/**/*.tsx"
  - "client/**/*.ts"
  - "**/*oracle*.ts"
  - "**/*price*.ts"
---

# Oracle-safety rules — TypeScript clients

Applies to `app/**/*.ts`, `client/**/*.ts`, `**/*oracle*.ts`, `**/*price*.ts`. Oracle-specific only;
general TS style comes from the kit's `typescript.md`.

1. **Prefer `@solana/kit`** (web3.js v2). Use legacy `@solana/web3.js` v1 only for existing code; delegate
   migration to the core skill's `/migrate-web3`.
2. **Mirror on-chain gating off-chain.** Any client read that drives a decision must check staleness
   (`publishTime`/slot age) and confidence, exactly like the program does.
3. **The client is never the trust boundary.** Anything that moves value must be re-checked on-chain; a
   client read is for UX/keepers only.
4. **No native `number` for on-chain-magnitude math.** Use `bigint` / a fixed-point library for price ×
   amount × decimals; native floats lose precision and mis-size positions.
5. **Atomic post + consume** for Pyth ephemeral updates; order the consume instruction after the post and
   **close ephemeral update accounts** to reclaim rent.
6. **Keeper cadence < on-chain staleness window**, or reads will (correctly) fail closed. A missed post
   must degrade to a paused action, never a stale trade.
7. **Never display or act on an unchecked price** — gate first, then use.
