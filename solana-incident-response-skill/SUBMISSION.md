# Submission: Solana Incident Response Skill

## One-Liner

`solana-incident-response` helps Solana teams triage suspected exploits, preserve evidence, enrich addresses/signatures with read-only RPC context, prepare SIRN/security escalation packets, draft user communications, and run a clean postmortem.

## Why It Should Be Added To Solana AI Kit

Most Solana agent skills help builders ship code. This one helps teams survive the moment when shipped code, keys, infrastructure, liquidity, or users may be at risk.

The gap is real:

- Solana skills already cover protocol development, DeFi integrations, RPC/data providers, frontend, testing, and security review.
- The first hour of a security incident is still mostly operational judgment: facts, containment, signers, partners, users, and evidence.
- Solana Foundation announced SIRN and expanded ecosystem security resources on April 6, 2026, so a skill that prepares clean responder packets is timely and useful.

## What Makes It Strong

- Valid `SKILL.md` package with trigger metadata and progressive disclosure.
- Clear safety guardrails: read-only RPC only, no signing, no private keys, no state-changing recommendations without explicit human approval.
- Solana-specific incident workflow: program IDs, upgrade authorities, multisigs, vaults, token mints, oracle accounts, CPI/account-validation/math/authority/root-cause categories.
- Deterministic helper scripts:
  - `generate_incident_brief.py`
  - `rpc_enrich_incident.py`
- Offline fixture-backed smoke test.
- Live read-only RPC spot check against `11111111111111111111111111111111`.

## Validation

```text
Skill validator: Skill is valid!
Offline smoke test: smoke test passed
Live RPC spot check: system program exists=true, executable=true, owner=NativeLoader1111111111111111111111111111111, errors=[]
```

## Bounty Fit

- Bounty: "Ship useful agent skills we can add to Solana AI Kit"
- Categories shown: Other, Content, Blockchain, Backend
- This skill is cross-domain and operational: backend/on-chain data, protocol safety, user comms, and security escalation.
