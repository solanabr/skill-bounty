## pipeit-skill

**Repo:** https://github.com/ahmadou5/pipeit-skill

A Claude Code skill that turns any agent into an expert `@pipeit/core` builder —
the type-safe Solana transaction builder built on `@solana/kit` (web3.js 2.x).

### Problem it solves

`@pipeit/core` is a full-featured library with three distinct APIs
(`TransactionBuilder`, `createFlow`, `executePlan`), four execution strategies
(standard/economical/fast/ultra), Jito bundle support, parallel RPC, direct TPU
submission, and a server-side Next.js handler. Agents working without dedicated
context consistently make correctness errors:

- Using `setFeePayer(address)` instead of `setFeePayerSigner(signer)` before executing
- Not setting compute budget for DeFi instructions
- Not handling `isBlockhashExpiredError` — silent failures under load
- Importing `@pipeit/core/server` in browser code
- Using `'ultra'` preset without `@pipeit/fastlane` installed
- Not knowing when to use TransactionBuilder vs createFlow vs executePlan

### What's included

| File                            | Purpose                                      |
| ------------------------------- | -------------------------------------------- |
| `skill/SKILL.md`                | Progressive router — load only what's needed |
| `skill/setup.md`                | Install, peer deps, RPC + signer setup       |
| `skill/transaction-builder.md`  | Full TransactionBuilder API                  |
| `skill/flow.md`                 | createFlow multi-step orchestration          |
| `skill/plans.md`                | executePlan + Kit instruction-plans          |
| `skill/execution-strategies.md` | Jito, parallel, TPU, execution presets       |
| `skill/server.md`               | @pipeit/core/server, Next.js tpuHandler      |
| `skill/error-handling.md`       | Typed errors, guards, diagnoseError          |
| `agents/pipeit-engineer.md`     | Specialized agent                            |
| `commands/build-tx.md`          | /build-tx scaffold command                   |
| `commands/debug-tx.md`          | /debug-tx diagnostic command                 |
| `rules/pipeit-rules.md`         | Enforced coding rules                        |

### Accuracy

All skill content is derived directly from `@pipeit/core` v0.2.7 TypeScript type
definitions and README — not from training data. Every method name, interface field,
and constant is verified against the published package.

### Install

```bash
git clone https://github.com/ahmadou5/pipeit-skill
cd pipeit-skill
./install.sh
```

MIT licensed.
