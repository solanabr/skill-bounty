---
description: "Audit data room completeness and identify missing documents"
---

# /data-room

Generate checklists and identify missing diligence documents.

## Purpose

Audit document completeness across fundraising, investor, security, legal, and financial categories.

## Inputs

**Required:** list of documents currently available
**Optional:** YAML profile with data_room.documents array

## Outputs

- Checklist with PASS/WARNING/CRITICAL per item
- Missing documents (prioritized)
- Upload order recommendation

## Workflow

1. Load [modules/data-room/SKILL.md](../skill/modules/data-room/SKILL.md)
2. Run `python skill/scripts/audit_data_room.py <profile>`
3. Reference [data-room-checklists.md](../skill/references/data-room-checklists.md)

## Example

```
/data-room
Have: pitch_deck, demo, cap_table, team_bios
Missing: audit, financial model, token memo
```

## Edge Cases

- **No token**: Mark token_legal_memo N/A
- **Pre-incorporation**: Incorporation docs CRITICAL with timeline
