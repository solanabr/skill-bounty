# Solana AI Kit Skill Bounty — Submission

This repo contains my submission for the Solana AI Kit Skill Bounty.

## Submitted Skill

### [solana-proof-pack-skill](./skills/solana-proof-pack-skill)

A Claude Code / Codex skill that turns messy Solana project evidence into founder-ready proof packs for grants, investors, partners, ecosystem updates, and public traction posts.

The skill helps builders answer the question every founder eventually faces:

> What can we prove about the project right now, and what should we avoid claiming?

It combines on-chain activity, fee/revenue attribution, wallet-retention framing, repo activity, security posture, and claim hygiene into a single evidence-first workflow.

Includes:

- Progressive `skill/SKILL.md` router with focused modules for intake, traction, fees, cohorts, repo signals, security posture, and safe claims.
- Commands for `/proof-pack`, `/grant-report`, and `/investor-update`.
- A specialist `proof-pack-analyst` agent and claim-hygiene rule.
- Dependency-free Python generator for deterministic proof-pack reports.
- Fixtures, CI, and unit tests.
- A generated sample proof pack showing safe claims, claims to avoid, and caveats.

## Why It Fills a Gap

Most founder tooling helps teams build or market. Very little helps them make accurate, defensible traction claims from Solana evidence.

This skill prevents common overstatements:

- wallet addresses -> "users"
- volume -> "revenue"
- estimated fees -> "net revenue"
- returning wallets -> "retention"
- audit/tests -> "secure"

That makes it useful for grant submissions, investor updates, partner diligence, Colosseum-style applications, and public traction announcements.

## Usage

To include this skill in the Solana AI Kit:

```bash
git submodule add https://github.com/Harshaaaaaaaa/solana-proof-pack-skill.git skills/solana-proof-pack-skill
```

Run the sample generator:

```bash
cd skills/solana-proof-pack-skill
python3 scripts/proofpack.py \
  --project fixtures/sample_project.json \
  --events fixtures/sample_events.json \
  --repo fixtures/sample_repo_activity.json \
  --output examples/sample-proof-pack.md
python3 -m unittest discover -s tests
```

## License

MIT

