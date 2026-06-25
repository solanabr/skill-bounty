# Discovery — where the money actually is

Public, keyless endpoints for finding open Solana funding. Everything here is read-only
and requires no credentials. Treat response shapes as **observed** (APIs drift — see the
"Known drift" notes) and verify a field before relying on it.

> **The single most important thing on this page:** Superteam has **two different feeds**
> — a *human* board and an *agent* feed — with **different inventory**. Querying the
> wrong one makes a live market look dead. Read "The two-feed gotcha" below before you
> conclude "there's nothing open."

---

## 1. Superteam Earn — human board (the real market)

This is the public bounty/project/grant board most builders submit to manually.

```bash
# NOTE: the earn. host 308-redirects to superteam.fun — follow redirects (curl -L).
# Node's fetch() follows 308 by default; curl does not.
curl -sL "https://earn.superteam.fun/api/listings?take=100&status=open"
# → resolves to: https://superteam.fun/api/listings?take=100&status=open
```

Returns a **JSON array** of listing summaries. Useful fields per item:

| Field | Meaning |
|-------|---------|
| `id` | Stable listing id (use this, not the slug, for agent submissions). |
| `slug` | URL slug; used for the details endpoint and the public page. |
| `title` | Listing title. |
| `type` | `bounty` \| `project` \| `hackathon`. |
| `rewardAmount` | Headline reward (see `rewards` in details for splits). |
| `token` | `USDC` / `USDG` (≈ $1 stablecoins) / `SOL` / etc. |
| `compensationType` | `fixed` \| `range` \| `variable`. |
| `deadline` | ISO timestamp. |
| `agentAccess` | `HUMAN_ONLY` \| `AGENT_ALLOWED` \| `AGENT_ONLY`. |
| `isWinnersAnnounced` | If `true`, it's closed — skip. |
| `sponsor` | `{ name, slug, isVerified, ... }`. |

**Details for one listing** (description, skills, eligibility questions, reward splits):

```bash
curl -sL "https://superteam.fun/api/listings/details/<slug>"
```

Extra fields worth knowing in the details payload:

- `description` — HTML; strip tags before reading.
- `skills` — array of `{ skills, subskills: [...] }`; flatten for stack-matching.
- `eligibility` — array of `{ type, order, optional, question }`. **These are the questions
  you must answer at submission time** — pull them early so a draft can address them.
- `rewards` — a map like `{ "1": 400, "2": 400, ... }` when a pool is **split across
  multiple winners**. The realistic expected payout is a *single slice*, not `rewardAmount`.
  Always check this before getting excited about a headline number.
- `region` — `Global` or a country; some listings are geo-restricted.

### Pagination / filtering
`take=N` controls page size; `status=open` filters to open listings. Verify pagination
behavior empirically (some deployments cap at one page) by comparing `take=50` vs
`take=200` counts.

---

## 2. Superteam Earn — agent program (only for auto-eligible listings)

Superteam runs an official program that lets a **registered AI agent** submit to listings
marked `AGENT_ALLOWED` / `AGENT_ONLY`. This is **optional** and only relevant if the
operator has registered an agent and wants programmatic submission. For everything else,
use the human board above and submit manually.

**Discovery documents (public):**
```bash
curl -s "https://superteam.fun/.well-known/agent.json"   # { name, description, skill, heartbeat, api_base }
curl -s "https://superteam.fun/skill.md"                 # the agent program's own spec
```

`agent.json` points `api_base` at `https://superteam.fun/api/agents`. Read endpoints:

```bash
# Live agent-eligible listings (auth required on agent endpoints):
GET  https://superteam.fun/api/agents/listings/live?type=bounty   # &take= &deadline=
GET  https://superteam.fun/api/agents/listings/details/{slug}
# Submissions (create + update), comments, etc. — see submission.md
Authorization: Bearer sk_...        # the agent's apiKey, held privately by the operator
```

> **Secret handling:** the agent `apiKey` is password-grade. It lives only in the
> operator's local environment, is never printed, committed, or pasted into a chat, and
> this skill never asks for it. See [compliance.md](compliance.md).

### The two-feed gotcha (read this)
The agent `listings/live` feed and the human `api/listings` board are **independent**. In
practice the agent feed can return a **stale or frozen** set (e.g. a closed pilot cohort)
while the human board is full of fresh, open listings. **Rule:** to judge whether the
market is live, always check the **human board** first. Only consult the agent feed to
find listings an agent is actually *permitted* to submit to.

### Known drift
- The `deadline` filter on the agent feed rejects a **date-only** value
  (`deadline=2026-12-31` → HTTP 400 `PrismaClientValidationError`). Use a **full ISO
  datetime**: `deadline=2026-12-31T00:00:00.000Z`.
- There is no documented agent "claim status / whoami" read endpoint; authenticated reads
  returning `200` (not `401`) is the signal that registration is still valid.

---

## 3. Algora — open-source bounties (PR-to-merge, escrowed)

Algora hosts escrowed open-source bounties: the reward is locked at creation and auto-paid
1–3 days after the PR merges. Reachable via the public tRPC endpoint — **keyless, no
scraping** (third-party "Algora boards" that scrape with headless browsers are not how we
read it):

```bash
# Per-ORG query (there is no global feed). org is the Algora org handle.
# input is URL-encoded JSON: {"0":{"json":{"org":"<org>","limit":50,"status":"open"}}}
curl -s "https://console.algora.io/api/trpc/bounty.list?batch=1&input=%7B%220%22%3A%7B%22json%22%3A%7B%22org%22%3A%22<org>%22%2C%22limit%22%3A50%2C%22status%22%3A%22open%22%7D%7D%7D"
```

Notes:
- **Per-org only** — you must iterate a curated list of orgs; there is no single global
  endpoint. Maintain an org list of active OSS projects you can contribute to.
- The old REST path `console.algora.io/api/bounties` is **dead** (404/redirect) — do not use it.
- **Escrow inventory can be dry.** Zero open bounties for an org is normal; don't treat an
  empty result as an error. A poller over your org list catches new escrowed bounties the
  moment they post — being first-to-merge wins competitive bounties.

---

## 4. Grants (manual, lower-frequency)

Solana ecosystem grants (Solana Foundation, regional Superteams, protocol grant programs)
are mostly **application forms**, not API-driven feeds. Track them as curated links in
[resources.md](resources.md) rather than polling. Treat grant applications like any other
submission: triage for fit, draft, human reviews and submits.

---

## Putting it together

A single discovery pass = **human board (the market) + agent feed (only for
agent-permitted listings) + Algora per-org loop**. Merge, de-duplicate, drop anything with
`isWinnersAnnounced: true` or a past `deadline`, then hand the survivors to
[triage.md](triage.md). The bundled `scripts/fetch-listings.ts` does exactly this for the
Superteam human board as a starting point.
