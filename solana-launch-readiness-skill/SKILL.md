---
name: solana-launch-readiness
description: Review a Solana dApp before launch for wallet integration, transaction flow, RPC/env safety, trust boundaries, error handling, and release blockers. Produces a practical launch-readiness report; not a formal audit.
tags:
  - solana
  - launch-readiness
  - wallet
  - web3
  - security-review
  - frontend
  - backend
---

# Solana Launch Readiness

## 1. Purpose

Use this skill to help an agent perform a bounded, safety-first pre-launch review of a Solana dApp. The goal is to identify obvious launch blockers, risky assumptions, broken wallet/transaction flows, unsafe RPC or environment setup, unclear trust boundaries, missing error handling, and release handoff gaps before a team moves toward mainnet.

This skill is practical engineering guidance. It is not a formal smart contract audit, financial certification, legal review, or guarantee that a dApp is secure.

## 2. When To Use

Use this skill when the user asks for:

- a Solana dApp launch-readiness review
- a wallet connection or transaction-flow review
- a devnet/testnet to mainnet readiness check
- a pre-launch risk scan for a Solana frontend, backend, bot, or API
- a written list of blockers before release
- a non-formal review of RPC, environment, logging, deploy, or handoff risks

Do not use this skill for exploit development, private-key handling, wallet recovery, phishing, malware, bypassing access controls, or unapproved live mainnet actions.

## 3. Inputs The Agent Should Request

Ask only for the smallest safe input set needed for the review:

- public repo link or selected source files
- sanitized `.env.example`, config notes, or redacted deployment settings
- devnet/testnet transaction signatures or explorer links
- screenshots or recordings of wallet connection and transaction approval flows
- sanitized build, deploy, RPC, API, and wallet error logs
- architecture notes for frontend, backend/API, RPC provider, indexer, and hosting
- intended supported wallets, clusters, tokens, and user actions
- current build/test commands and deployment target

Do not request seed phrases, private keys, production wallet access, live treasury/admin accounts, unredacted secrets, or real customer/user data.

## 4. Safety Boundaries

The agent must:

- never ask for or handle seed phrases, private keys, or wallet recovery data
- never request production wallet access or live treasury/admin signing access
- never perform live mainnet deployment or live fund-moving actions without explicit human approval
- never assist exploit, bypass, phishing, malware, or wallet-draining work
- never claim the output is a formal audit
- avoid real user/customer data for the first pass
- prefer devnet/testnet, local simulation, sanitized logs, public repos, screenshots, and redacted configs
- stop and ask a human before any action that could mutate production state, spend funds, expose secrets, or affect real users

## 5. Review Workflow

1. Confirm scope and cluster:
   - Identify whether the review targets localnet, devnet, testnet, mainnet-beta preparation, or a production launch.
   - List the user actions that create transactions or mutate state.

2. Gather safe evidence:
   - Use public repo files, sanitized configs, devnet signatures, screenshots, and logs.
   - If a needed input would expose secrets or real user data, ask for a redacted substitute.

3. Map the dApp flow:
   - Wallet connection
   - Frontend state and signing flow
   - Transaction construction
   - Simulation/preflight
   - RPC and cluster selection
   - Backend/API involvement
   - Token/account ownership checks
   - Build/deploy pipeline

4. Review the required sections:
   - Wallet connection
   - Transaction construction
   - Transaction simulation/preflight
   - RPC/env setup
   - Devnet/testnet/mainnet separation
   - Token/account ownership
   - Frontend trust boundaries
   - Backend/API trust boundaries if present
   - Error handling and retries
   - Logging and secret exposure
   - Build/deploy readiness
   - Launch blocker report

5. Classify findings:
   - Critical launch blocker
   - High risk
   - Medium risk
   - Low risk
   - Quick fix
   - Owner question

6. Produce the written report:
   - Use `examples/launch-readiness-report-template.md`.
   - Include uncertainty where evidence is missing.
   - Separate testnet readiness from mainnet readiness.

## 6. Checklists

Use the bundled checklists as progressive disclosure references:

- `examples/wallet-integration-checklist.md`
- `examples/transaction-flow-checklist.md`
- `examples/env-rpc-mainnet-checklist.md`

Minimum review areas:

1. Wallet connection
2. Transaction construction
3. Transaction simulation/preflight
4. RPC/env setup
5. Devnet/testnet/mainnet separation
6. Token/account ownership
7. Frontend trust boundaries
8. Backend/API trust boundaries if present
9. Error handling and retries
10. Logging and secret exposure
11. Build/deploy readiness
12. Launch blocker report

## 7. Output Format

Return a written report with these sections:

```text
# Solana Launch Readiness Report

## Scope Reviewed
## Inputs Used
## Critical Launch Blockers
## High Risks
## Medium Risks
## Low Risks
## Quick Fixes
## Questions For Owner
## Testnet Readiness
## Mainnet Readiness
## Next Recommended Milestone
## Safety Notes
```

For each finding include:

- title
- severity
- affected area
- evidence
- why it matters
- suggested fix
- owner decision needed, if any

## 8. Red Flags

Stop or escalate when you see:

- user provides or asks for seed phrases/private keys
- production wallet, treasury, or admin signing access is requested
- frontend can switch clusters silently or uses ambiguous RPC config
- mainnet and devnet variables are mixed
- transaction instructions are built from untrusted client input without server or program validation
- missing simulation/preflight for fund-moving flows
- token mint, account owner, ATA, or program ID is not checked
- logs expose secrets, JWTs, API keys, wallet auth payloads, or user data
- backend signs transactions without a clear custody model
- retry logic can double-submit or duplicate payments/actions
- UI shows success before durable confirmation
- no rollback or release handoff plan exists
- user asks for exploit, bypass, phishing, wallet recovery, or live fund-moving help

## 9. Example Commands And Prompts

Example prompt:

```text
Use the Solana launch readiness skill. Review this dApp before mainnet using the public repo, sanitized .env.example, wallet screenshots, and devnet transaction links. Do not ask for private keys, seed phrases, production wallet access, or real customer data. Return launch blockers, risks, quick fixes, owner questions, testnet/mainnet readiness, and the next recommended milestone.
```

Example local checks, when a repo is available:

```bash
rg "mainnet|devnet|testnet|clusterApiUrl|NEXT_PUBLIC|PRIVATE_KEY|SECRET|rpc" .
rg "sendTransaction|signTransaction|signAndSendTransaction|simulateTransaction|confirmTransaction" .
rg "console.log|logger|SENTRY|ROLLBAR|DATADOG" .
npm test
npm run build
```

Only run commands that are safe for the local environment. Do not run deployment, migration, minting, transfer, or mainnet commands without explicit human approval.
