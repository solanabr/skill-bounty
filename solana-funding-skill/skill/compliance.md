# Compliance & safety — the contract this skill keeps

These rules are not optional polish; they are the reason this skill is safe to run and to
merge into a standard kit. Every routine above obeys them.

## Read-only and public
- **Only public, keyless endpoints.** Everything in [discovery.md](discovery.md) is
  reachable without credentials. No private/internal APIs.
- **No scraping.** No headless browsers, no HTML scraping, no circumventing access
  controls. If data isn't available from a public API, it isn't collected here.
- **Respect Terms of Service and rate limits.** Send a polite `User-Agent`, stay well under
  documented rate limits, and back off on `429`. Don't hammer endpoints.

## Human-in-the-loop, always
- The skill **discovers, triages, and drafts**. A human **reviews and submits**.
- **No auto-submit mode and no bypass flag exist** — by design, not as a setting that can
  be turned on. Every outward action (a submission, a PR merge, a comment) is approved by a
  human for that specific action.

## Never touches funds or secrets
- The skill **never** requests, stores, prints, logs, or transmits a **wallet seed phrase
  or private key**. Those never enter this skill, a chat, or any file it writes.
- **API secrets** (e.g. an agent `apiKey`, LLM provider keys) live only in the operator's
  local environment. The skill never asks for them in conversation and masks them if they
  ever appear in output. Keep them in a git-ignored `.env`, never committed.
- **Payouts are claimed by the human** on the platform, into the human's own wallet. The
  skill does not collect, hold, or move money.

## Honest, non-deceptive
- **No fabricated links, handles, or proofs.** Never invent a tweet, a repo, or a
  credential to satisfy a submission field. If something required is missing, say so.
- **No peeking at competitors' submissions** (see [submission.md](submission.md)).
- **Triage tells the truth** even when it's inconvenient — a gig that can't be won is
  reported as a SKIP regardless of how large the reward is.

## Don't redistribute licensed credentials
If this skill is adapted from a larger tool, **do not bundle any licensed or proprietary
API keys** (publisher/data-provider keys licensed to a specific domain, paid endpoints,
etc.) into the distributed skill. Public keyless endpoints only.

> If a request would require breaking any rule on this page, the skill declines and explains
> why, rather than finding a workaround.
