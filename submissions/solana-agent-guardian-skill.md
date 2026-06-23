# solana-agent-guardian-skill

## Public skill repo

https://github.com/just9in/solana-agent-guardian-skill

## Summary

solana-agent-guardian-skill is a Solana AI Kit skill for building safer AI agents that interact with Solana wallets, signing flows, transaction simulation, policy engines, human approvals, audit logs, and emergency controls.

## Problem

Solana AI agents are increasingly being used for swaps, payments, marketplaces, escrow, subscriptions, automation, and autonomous workflows.

The dangerous part is not just generating Solana code. The dangerous part is giving an AI agent wallet access without controls.

This skill helps coding agents design safer wallet access patterns, transaction review systems, spend limits, allowlists, deny rules, approval flows, logging, simulation checks, and incident response workflows.

## What is included

- Progressive skill hub at `skill/SKILL.md`
- Focused skill files for wallet access, policy engines, transaction simulation, transaction risk scoring, approval UX, audit logs, signer integrations, threat modeling, emergency controls, and testing fixtures
- Optional commands for generating wallet policies, reviewing transactions, scaffolding guardian systems, and incident response
- Optional agent definition for Solana AI wallet security review
- Policy schema and example policies
- Transaction review fixtures and validation scripts
- Installer and validation scripts
- MIT license

## Fit with Solana AI Kit

The skill follows the Solana AI Kit reference structure:

- `skill/` folder
- comprehensive `SKILL.md` entry point
- progressive, token-efficient routing to focused `.md` files
- optional `agents/`, `commands/`, and `rules/`
- installer script
- clear README
- MIT license

## License

MIT
