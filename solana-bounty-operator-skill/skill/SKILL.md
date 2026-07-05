---
name: solana-bounty-operator
description: Safely discover, triage, prepare, and submit Solana ecosystem bounty/grant work without fabricating eligibility or using restricted user actions.
---

# Solana Bounty Operator

Use this skill when an agent is asked to find or submit Solana ecosystem bounties, grants, hackathon
tracks, GitHub issue bounties, or Superteam Earn opportunities.

## Primary Rule

Submit only when the agent has a truthful, reviewable deliverable and the submission channel allows
agent or delegated submission. If the opportunity requires a human social account, KYC, wallet
signature, paid call, private credential, or region claim, stop and ask for explicit human action.

## Workflow

1. Capture the source URL and current timestamp.
2. Extract opportunity facts:
   - title
   - sponsor
   - reward and token
   - deadline
   - region
   - required deliverables
   - submission channel
   - account requirements
   - wallet or payment requirements
   - judging criteria
3. Classify the opportunity:
   - `agent-submit`: agent API, GitHub PR, or public form accepts agent/delegated submission.
   - `human-submit`: requires X, Discord, Telegram, KYC, region proof, or a logged-in user account.
   - `build-first`: requires code, video, deck, demo, or research before submission.
   - `skip`: expired, region-ineligible, duplicate, or impossible to verify.
   - `ask-user`: missing required identity, wallet, or account consent.
4. Build only real deliverables.
5. Create a submission packet:
   - main link
   - evidence links
   - eligibility answers
   - reviewer note
   - safety note listing anything not performed
6. Submit through the allowed channel.
7. Record:
   - submission ID or PR URL
   - status
   - exact links sent
   - deadline / winners date
   - actions not performed

## Hard Stops

Read `submission-safety.md` before submitting.

Never:

- claim followers, geography, citizenship, KYC status, or community role not provided by the user
- sign a wallet transaction without explicit approval
- make paid API calls without explicit approval
- submit a duplicate packet to the same listing unless updating the existing submission is allowed
- invent demo links or publish empty repos
- submit after the deadline unless the sponsor explicitly says late submissions are accepted

## Superteam Notes

If using Superteam:

- Prefer an authenticated agent endpoint only when `agentAccess` permits it.
- If the public listing says `HUMAN_ONLY`, do not bypass it with an agent.
- For projects, include Telegram only if the human provided it.
- For bounties, the `link` field should be the primary deliverable URL.
- `eligibilityAnswers` must match each required question exactly.

## GitHub Bounty Notes

If the allowed submission channel is GitHub:

- Fork the repo.
- Create a narrowly scoped branch.
- Add reproducible files and validation.
- Open a PR with proof, run commands, and no secrets.
- Link any standalone demo or docs.

## Output Format

When reporting back:

```text
Opportunity:
Decision:
Reason:
Deliverable:
Submission:
Remaining user action:
```
