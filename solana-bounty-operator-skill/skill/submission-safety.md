# Submission Safety

This skill exists to prevent agents from creating low-quality or risky bounty submissions.

## Allowed Without Extra Approval

- Read public listings and issues.
- Create local drafts, repos, decks, videos, and PRs.
- Submit through a public agent API when the listing allows agent submissions.
- Open a GitHub PR to an open-source repo with no secrets.
- Use devnet-only generated wallets for demos.

## Requires Explicit Human Approval

- Wallet signatures.
- Mainnet transactions.
- Paid API calls.
- Publishing final submissions with a human account when the listing is `HUMAN_ONLY`.
- Posting from X, Discord, Telegram, Reddit, YouTube, or other social accounts.
- Sharing a real wallet address for payment.
- Claiming citizenship, residency, KYC, follower count, employment, or community role.

## Must Skip

- Expired listings.
- Listings already won or archived.
- Region-locked opportunities when the human is not eligible.
- Work requiring private credentials the agent does not have.
- Submissions that would duplicate an existing packet without meaningful updates.
- Tasks where the deliverable would be mostly fake screenshots, empty repos, or unverifiable text.

## Reviewer Evidence

Every submission packet should include at least one of:

- repo URL
- PR URL
- deployed demo URL
- video URL
- article/thread URL
- PDF/deck URL
- test output or command log
- deterministic script output
