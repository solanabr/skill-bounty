# Investor Database

Structured database of crypto and Solana-focused investors for matching and outreach planning.

## Data Policy

- Records are compiled from **publicly available** information (official websites, portfolio pages, fund announcements).
- Every record includes a `source_url` for verification.
- `last_verified` indicates when the record was last reviewed — not a guarantee of current fund activity.
- Check sizes and thesis summaries are **approximate** and change frequently.

## Important Disclaimers

1. **Do not treat this database as exhaustive or authoritative.** Many funds are selective, inactive, or have changed thesis.
2. **Never invent investors.** If a firm is not in this database, research it independently before outreach.
3. **Verify before contacting.** Confirm current investment focus, partner names, and check size directly from the fund.
4. This skill **does not guarantee** introductions, responses, or investment.

## Schema

See [schema.json](schema.json). Required fields:

| Field | Description |
|-------|-------------|
| `name` | Fund or investor name |
| `stage` | Investment stages (pre-seed, seed, series-a, etc.) |
| `sector` | Sector focus areas |
| `check_size` | Typical check size range |
| `location` | HQ or primary geography |
| `portfolio_themes` | Thematic areas |
| `preferred_business_model` | protocol, application, infrastructure, etc. |
| `website` | Official website |
| `investment_thesis` | Public thesis summary |
| `solana_focus` | high, medium, or low |
| `last_verified` | ISO date of last review |
| `source_url` | Verification link |

## Contributing

To add or update investors, edit `investors.json` and run `bash validate.sh`. Include a valid `source_url` for every new record.
