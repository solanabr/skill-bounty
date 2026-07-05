# /triage-bounty

Use this command when the user asks to find, evaluate, or submit Solana bounties.

## Input

- Listing or issue URL
- Optional user-provided accounts and eligibility facts

## Steps

1. Fetch the source.
2. Extract facts into JSON.
3. Run `scripts/triage-listing.mjs` if the source is a structured listing.
4. Apply `skill/submission-safety.md`.
5. Return a decision:
   - `agent-submit`
   - `human-submit`
   - `build-first`
   - `skip`
   - `ask-user`
6. If `agent-submit`, create the deliverable and submit.
7. Record submission ID or PR URL.

## Response Template

```text
Decision:
Why:
Work I can do now:
User action needed:
Submission/evidence link:
```
