# solana-bounty-operator-skill

An agent skill for safely finding, triaging, and preparing submissions for Solana ecosystem bounties.

The skill is designed for AI coding agents that operate around Superteam, GitHub PR bounties,
hackathons, and grant-style opportunities. Its job is not to spam submissions. Its job is to decide
whether a task is eligible, whether the agent can honestly complete it, what evidence is required,
and which submission channel is allowed.

## Why This Skill Exists

Solana builders now discover work across Superteam Earn, GitHub issues, hackathons, and partner
grant pages. Agents can help, but without a safety workflow they easily make costly mistakes:

- submitting after deadline
- ignoring region or KYC restrictions
- duplicating a previous submission
- claiming social reach or wallet ownership they cannot prove
- publishing low-evidence work that cannot be reviewed
- calling paid APIs or signing wallets without explicit approval

This skill gives agents a repeatable operating procedure for bounty work.

## What It Does

- Reads a listing or issue and extracts deadline, region, reward, required links, account needs, and
  accepted submission channels.
- Classifies the opportunity as `agent-submit`, `human-submit`, `build-first`, `skip`, or `ask-user`.
- Produces a deliverable plan with evidence requirements.
- Builds a submission packet with links, answers, and reviewer notes.
- Blocks unsafe actions such as fake region claims, fabricated followers, wallet signatures, and
  duplicated submissions.

## Files

- `skill/SKILL.md` - main agent instructions
- `skill/sources.md` - how to inspect Superteam/GitHub opportunities
- `skill/submission-safety.md` - hard stop rules
- `scripts/triage-listing.mjs` - deterministic listing triage helper
- `examples/superteam-listing.example.json` - sample input
- `examples/triage-output.example.json` - sample output
- `commands/triage-bounty.md` - slash-command style workflow
- `agents/bounty-operator.md` - suggested agent persona
- `validate.sh` - local smoke validation

## Quick Check

```bash
cd solana-bounty-operator-skill
./validate.sh
node scripts/triage-listing.mjs examples/superteam-listing.example.json
```

## Fit With Solana AI Kit

This skill complements coding and Solana transaction skills by handling the work acquisition layer:
which bounty to work on, whether the agent may submit, and what proof must be attached. It is useful
for autonomous Solana contributors, hackathon agents, and teams running bounty pipelines.
