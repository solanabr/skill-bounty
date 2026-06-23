# Payment Watch

Use this after a PR, bounty, listing, or submission has public movement.

## Status Vocabulary

Use precise states:

- `submitted`: artifact is submitted, no acceptance yet
- `reviewed`: sponsor or maintainer responded
- `accepted`: maintainer/platform says the work will receive reward or is selected
- `claimable`: platform exposes a claim flow or asks for payout details
- `payout-ready`: payout account/details accepted or payment queued
- `paid`: funds received or platform marks payment complete

Do not mark points, labels, merged PRs, or vague praise as paid.

## Evidence to Capture

For each update, capture:

- source URL
- timestamp and timezone
- amount and token/currency
- who confirmed it
- exact action needed, if any
- deadline, if any
- whether the human must handle KYC, tax, wallet, Stripe, or bank details

## Follow-Up Rules

- Do not chase maintainers for payment unless there is a concrete blocker or the platform asks for an action.
- Prefer one concise follow-up after the platform's normal processing window.
- If the next step requires private payment data, ask the human to complete it directly.
- Never send private keys, seed phrases, or full identity documents through chat.

## Alerting

Send an urgent alert only for:

- payment instructions
- security/account issues
- same-day hard deadlines
- maintainer requests that require human action

No-change checks should stay quiet.

