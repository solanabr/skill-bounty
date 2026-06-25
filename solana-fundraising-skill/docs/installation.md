# Installation Guide

## Quick Install

```bash
# Claude Code (.claude/)
bash install.sh /path/to/your-project

# Cursor / Windsurf (.agents/)
bash install.sh --agents /path/to/your-project
```

## Local Development

```bash
SOLANA_FUNDRAISING_SKILL_LOCAL_SRC=/path/to/solana-fundraising-skill bash install.sh .
```

## Requirements

- Python 3.9+ for deterministic scoring scripts
- Git (for remote install)
- Bash (Git Bash on Windows)

## Post-Install

1. Create `$CONFIG_DIR/context/fundraising.md` with project details
2. Invoke `/fundraise-prepare` or `/investor-match`
3. Run validation: `bash validate.sh`

## Solana AI Kit Submodule

Add to `.claude/skills/ext/solana-fundraising/` and register in kit Task Routing table:

```
| Fundraising, investors, tokenomics, grants | ext/solana-fundraising/SKILL.md |
```

## Directory After Install

```
your-project/
├── .claude/          # or .agents/
│   ├── skills/solana-fundraising/
│   ├── commands/       # fundraising commands merged
│   ├── agents/
│   ├── rules/
│   └── context/
│       └── fundraising.md
```

## Troubleshooting

- **Python not found:** Install Python 3.9+ and ensure `python` is on PATH
- **Scripts fail on profile:** Use YAML format from examples/profiles/
- **Investor not in database:** Research independently; do not invent records
