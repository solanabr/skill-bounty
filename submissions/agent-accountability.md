# Agent Accountability Skill

Public repo: https://github.com/Jennycruzy/agent-accountability-skill

Skill path in this PR: `skills/agent-accountability/`

## What it solves

Autonomous Solana agents need a way to prove what they decided, when they decided it, and whether their stated convictions were actually calibrated against real outcomes. This skill adds:

- Tamper-evident decision ledgers with hash-chain verification
- Solana devnet anchor path via SPL Memo
- Outcome-grounded calibration scoring over real Jupiter Predict resolutions
- MCP read path, optional x402 pay-per-verify server, and registry-ready reputation attestations

## Install

```bash
cd skills/agent-accountability
./install.sh -y
```

The installer installs this addon and fetches `solana-dev` as a sibling core skill. No git submodule initialization is required.

## Verification

```bash
npm install
npm test
npx tsc --noEmit
npm audit
npm run verify-chain
npm run score
npm run attest
```

