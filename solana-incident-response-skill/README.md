# Solana Incident Response Skill

`solana-incident-response` is an agent skill for triaging Solana security incidents: suspected exploits, compromised admin keys, malicious upgrades, drained treasuries, oracle manipulation, abnormal withdrawals, frontend compromise, and emergency user communications.

It was built for Superteam Brasil's "Ship useful agent skills we can add to Solana AI Kit" bounty.

## Why This Skill

Solana already has strong agent skills for development, protocol integrations, tooling, and security review. What is missing is an operator skill for the first hour of an incident, when teams need to preserve evidence, classify severity, contain risk, coordinate signers, prepare security escalation, and communicate without making the situation worse.

Solana Foundation announced expanded ecosystem security programs and SIRN, the Solana Incident Response Network, on April 6, 2026. This skill helps teams prepare the kind of clean, secrets-free packet responders need.

## What Is Included

- `solana-incident-response/SKILL.md`: the loadable skill with trigger metadata and the core response workflow.
- `solana-incident-response/references/incident-playbook.md`: evidence fields, escalation packet, public update template, containment checklist, root-cause categories, and postmortem structure.
- `solana-incident-response/scripts/generate_incident_brief.py`: deterministic helper that turns incident facts JSON into a normalized severity/classification brief.
- `solana-incident-response/scripts/rpc_enrich_incident.py`: optional read-only Solana JSON-RPC enrichment for account owners, executable flags, data lengths, recent signatures, and provided transaction summaries.
- `examples/active-exploit.json`: sample incident facts file.
- `examples/rpc-fixture.json`: fixture for offline enrichment tests.
- `tests/smoke.ps1`: minimal smoke test for the helper script.

## Example

```bash
python solana-incident-response/scripts/rpc_enrich_incident.py examples/active-exploit.json --out incident-enrichment.json
python solana-incident-response/scripts/generate_incident_brief.py examples/active-exploit.json --enrichment incident-enrichment.json
```

Expected highlights:

```json
{
  "severity": "critical",
  "missing_fields": [],
  "escalation_packet": {
    "subject": "[SEV-CRITICAL] Solana incident escalation: Example DeFi"
  }
}
```

For a deterministic offline run:

```bash
powershell -ExecutionPolicy Bypass -File tests/smoke.ps1
```

The smoke test uses `examples/rpc-fixture.json`; it does not depend on public RPC.

## What Makes It Submission-Grade

I compared this package against standout Solana skills from the Solana Foundation, Helius, and Jupiter ecosystems. The common traits were:

- clear trigger metadata
- progressive references instead of one giant prompt
- real operational guardrails
- runnable examples
- deterministic tests
- current source links
- narrow helper scripts for work the agent should not improvise every time

This submission follows that pattern while staying focused on one high-value gap: incident response for Solana teams.

## Validation

```text
Skill validator: Skill is valid!
Offline smoke test: smoke test passed
Live RPC spot check: system program exists=true, executable=true, owner=NativeLoader1111111111111111111111111111111, errors=[]
```

## Install

Copy the `solana-incident-response` folder into an agent skills directory, or reference the folder directly from an agent runtime that supports `SKILL.md` based skills.

For Codex-style skill validation:

```bash
python path/to/skill-creator/scripts/quick_validate.py solana-incident-response
```

## Bounty Fit

- Listing: "Ship useful agent skills we can add to Solana AI Kit"
- Sponsor: Superteam Brasil
- Status: Open / Global
- Skill categories shown: Other, Content, Blockchain, Backend
- Winner announcement shown on listing: July 08, 2026

## Sources

- Superteam Earn listing: https://superteam.fun/earn/listing/skills/
- Solana Agent Skills index: https://solana.com/skills
- Solana ecosystem security and SIRN announcement: https://solana.com/news/solana-ecosystem-security

## License

MIT
