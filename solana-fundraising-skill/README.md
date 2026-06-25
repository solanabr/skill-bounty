# Solana Fundraising Skill

AI-powered fundraising copilot for Solana founders. Assess readiness, match investors, review tokenomics, prepare diligence materials, discover grants, and generate investor outreach.

Built for the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit) ecosystem with progressive-loading skill modules and deterministic scoring engines.

## Features

| Engine | Command | Description |
|--------|---------|-------------|
| Readiness Scoring | `/fundraise-prepare` | 100-point deterministic framework across Team, Product, Traction, Tokenomics, Security, Market |
| Investor Matching | `/investor-match` | Rank 100+ verified investors by stage, sector, and Solana fit |
| Tokenomics Review | `/tokenomics-review` | Risk scoring against 2026 Solana ecosystem benchmarks |
| Due Diligence | `/diligence-check` | Pass/Warning/Critical investor readiness reports |
| Outreach | `/investor-email` | Cold emails, updates, follow-ups — founder tone |
| Grant Matching | `/grant-match` | Solana grants, accelerators, hackathons, dev programs |
| Data Room | `/data-room` | Checklists with automatic gap detection |
| Runway Analysis | `/runway-report` | Treasury, burn, revenue, funding recommendations |
| Strategy | `/raise-strategy` | Round timing, narrative, milestone planning |

## Quick Start

```bash
# Install into a project (Claude Code)
bash install.sh /path/to/your-project

# Install for Cursor / Windsurf / other agents
bash install.sh --agents /path/to/your-project

# Local development
SOLANA_FUNDRAISING_SKILL_LOCAL_SRC=/path/to/solana-fundraising-skill bash install.sh .
```

Then invoke commands like `/fundraise-prepare` or `/investor-match`.

## Repository Structure

```
skill/          Routing hub, modules, scripts, references
commands/       Slash command workflows
agents/         Specialist agent definition
rules/          Behavioral constraints
investors/      Verified investor database (100+ firms)
grants/         Grants, accelerators, programs
examples/       Startup profiles and sample outputs
tests/          Schema validation and engine tests
docs/           Architecture, workflows, contribution guide
```

## Deterministic Scoring

When structured input is available, Python engines produce reproducible scores before qualitative analysis:

```bash
python skill/scripts/score_readiness.py examples/profiles/ai-agent-startup.yaml
python skill/scripts/match_investors.py examples/profiles/ai-agent-startup.yaml --top 10
python skill/scripts/analyze_runway.py --treasury 850000 --burn 95000 --revenue 12000
```

## Validation

```bash
bash validate.sh
# Windows / no bash:
node validate.js

python -m pytest tests/ -q
# or: python -m unittest discover -s tests
```

## Documentation

- [Architecture](docs/architecture.md)
- [Features](docs/features.md)
- [Workflows](docs/workflows.md)
- [Installation](docs/installation.md)
- [Contributing](docs/contributing.md)
- [Best Practices](docs/best-practices.md)

## Solana AI Kit Integration

This skill installs as `$CONFIG_DIR/skills/solana-fundraising/`. For upstream kit integration, add as a submodule at `.claude/skills/ext/solana-fundraising/` and register in the kit Task Routing table.

## License

MIT — see [LICENSE](LICENSE).

## Disclaimer

This skill provides informational guidance only. It does not guarantee fundraising success, provide legal advice, or provide financial advice. Verify all investor and grant data before outreach.