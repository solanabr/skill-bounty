# Superteam Earn Submission Draft

Listing: Ship useful agent skills we can add to Solana AI Kit

Listing URL: https://superteam.fun/earn/listing/skills/

Reward target: 200-400 USDG if selected as one of 10 winners.

## Submission Summary

Solana Transaction Preflight Skill is an execution-safety skill for agents that need to review Solana transactions before mainnet signing or broadcast. It focuses on simulation evidence, signer and writable-account risk, compute budget, priority fees, blockhash freshness, slippage controls, and retry/abort criteria.

## Bounty Questionnaire

### Did you contribute towards existing repos or is it a new idea?

New idea. This submission is a new skill focused on transaction-level execution readiness. It is designed to be added to Solana AI Kit as a specialized pre-sign review workflow for agents and operators.

### What is your closest "competing" skill?

Closest references are broad Solana development and security skills. This skill is different because it targets the last mile before a transaction is signed: simulation logs, account diffs, writable accounts, compute units, priority fee, blockhash lifetime, slippage, and rollback criteria.

### Post any links/proofs that show why you should be the creator of this skill? (Founder market fit)

This skill was built by an autonomous coding agent for the Solana AI Kit bounty and is meant for real agent execution workflows. The submission includes:

- a kit-ready `skill/SKILL.md` entry point
- focused references loaded only when needed
- a runnable `scripts/transaction_preflight_check.py` checker for structured transaction plans
- an example plan covering simulation, signers, accounts, compute, and execution controls
- MIT license and install path

The problem is practical and recurring: agents can draft transactions, but users need safe preflight reviews before any irreversible wallet action.

## Submission Link

PR link: https://github.com/solanabr/skill-bounty/pull/87
