---
name: data-room
description: Generate fundraising and investor data room checklists with automatic gap detection. Use when preparing diligence materials or auditing document completeness.
---

# Data Room Generator

## Workflow

1. Collect list of documents founder has ready
2. Run `python skill/scripts/audit_data_room.py <profile.yaml>`
3. Cross-reference [data-room-checklists.md](../../references/data-room-checklists.md)
4. Output gap analysis with PASS/WARNING/CRITICAL

## Checklist Categories

- Fundraising checklist
- Investor data room checklist
- Security checklist
- Legal checklist
- Financial checklist

## Required Outputs

- Per-item status
- Missing documents (prioritized)
- Critical blockers highlighted
- Recommended upload order

## Priority Order for Founders

1. Pitch deck + cap table
2. Product demo + metrics
3. Incorporation + founder agreements
4. Treasury report + burn analysis
5. Security docs (audit or roadmap)
6. Token legal memo (if applicable)

## Edge Cases

- **First-time founders**: Provide templates list, not legal drafts
- **Protocol without token**: Skip token_legal_memo as N/A
- **Stealth**: Use redacted versions; mark as WARNING not CRITICAL
