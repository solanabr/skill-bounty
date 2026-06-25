---
name: grant-match
description: Match Solana projects with grants, accelerators, hackathons, and developer programs. Use when seeking non-dilutive funding or ecosystem programs.
---

# Grant Matching Engine

## Workflow

1. Confirm project category, stage, technical maturity
2. Run `python skill/scripts/match_grants.py <profile.yaml> --top 15`
3. Reference [grants/grants.json](../../../grants/grants.json)
4. Rank by fit; explain eligibility and application considerations

## Match Factors

- Category alignment (40%)
- Stage fit (40%)
- Deadline proximity (15%)
- Ecosystem relevance (implicit in category)

## Required Outputs

- Ranked opportunities with fit scores
- Why each fits
- Application considerations
- Expected outcomes (realistic — no guarantee of acceptance)
- Verify deadlines via official URLs

## Program Types

| Type | When to prioritize |
|------|-------------------|
| grant | Non-dilutive, milestone-based |
| accelerator | Need mentorship + cohort |
| hackathon | Early prototype, visibility |
| developer_program | Infrastructure credits |
| infrastructure | RPC/indexing needs |
| startup_support | Strategic ecosystem partners |

## Edge Cases

- **Missed deadline**: Flag as low priority; suggest rolling alternatives
- **Wrong vertical**: Do not force-fit; recommend better-aligned programs
- **Need cash now**: Grants are slow — set 8–12 week expectation
