---
description: "Generate investor outreach emails and updates"
---

# /investor-email

Generate cold emails, warm intros, updates, follow-ups, and announcements.

## Purpose

Produce founder-tone investor communications that are concise and evidence-based.

## Inputs

**Required:** email type (cold / warm / update / follow-up / announcement)
**Required:** recipient or fund name, key traction metric
**Optional:** prior conversation context, mutual connection

## Outputs

- Subject line
- Email body (150–250 words for cold; shorter for follow-up)
- "Verify before sending" reminder

## Workflow

1. Load [modules/outreach/SKILL.md](../skill/modules/outreach/SKILL.md)
2. Pull fund thesis from investors DB if available
3. Match tone to experienced founder — no hype

## Example

```
/investor-email cold
To: Anagram | Project: AgentFlow | Hook: 2,400 MAU, Solana agent payments
```

## Edge Cases

- **No traction**: Lead with team + demo; never fabricate metrics
- **Follow-up after no response**: One new data point; under 80 words
