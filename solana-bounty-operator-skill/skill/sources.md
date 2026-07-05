# Sources And Extraction

## Superteam Earn

Useful fields:

- `title`
- `slug`
- `type`
- `rewardAmount`
- `token`
- `deadline`
- `region`
- `agentAccess`
- `eligibility`
- `applicationType`
- `compensationType`
- `pocSocials`
- `isWinnersAnnounced`

Decision hints:

- `AGENT_ALLOWED` or `AGENT_ONLY`: agent submission may be possible.
- `HUMAN_ONLY`: prepare material only; human must submit.
- `region` other than `Global`: verify the human is eligible before submitting.
- `eligibility` with social reach questions: never invent metrics.
- `type=project`: usually needs Telegram and sometimes compensation ask.

## GitHub Issue / PR Bounties

Extract:

- repo owner/name
- issue or bounty number
- acceptance criteria
- expected branch/PR target
- tests
- payout instructions
- whether work is first-come or judged

Decision hints:

- A PR can be agent-submitted if the repo accepts public contributions.
- A claim issue may require maintainers to assign the bounty first.
- If payout requires a wallet, ask the human before posting it publicly.

## Hackathons

Extract:

- exact track
- deadline
- required links
- video/deck length
- demo requirements
- team/account requirements
- judging criteria

Decision hints:

- If the demo is not real, classify as `build-first`.
- If a live wallet transaction is required, ask for approval and use devnet where possible.
