---
name: solana-api
description: Make ANY Solana/crypto API agent-usable — first-call-correct. A generalizable procedure for the four jobs an agent fails on a new API: DISCOVERY (pick the right endpoint/method among hundreds), ACCESS & AUTH (the key/header/scope handshake the docs don't spell out), FIRST-CALL-CORRECT (get the request shape right the first time — path vs query vs body, units, idempotency keys, enums), and DRIFT (re-comprehend when the API changes instead of hand-patching). Ships marquee playbooks for Helius (RPC + DAS), Jupiter (quote→swap), and CLMM (Orca Whirlpools / Raydium CLMM / Meteora DLMM), plus a power-path: point `gecko-surf` at any OpenAPI to auto-generate first-call-correct MCP tools. This is the comprehension layer the other Solana skills sit on top of. Use before an agent calls an unfamiliar Solana/crypto API. NOT a single-protocol wrapper — it teaches the agent to call any API correctly.
user-invocable: true
---

# Solana API Comprehension Skill

> **Extends**: `solana-dev-skill` — core Solana development (programs, frontend,
> testing, security). This skill is the **addon for the read/write APIs** your
> agent must call but the core skill doesn't cover: Helius, Jupiter, the CLMM
> protocols, and every long-tail Solana/crypto API behind human-shaped docs.
>
> Every other skill in the bounty teaches **one** protocol. This one teaches the
> agent to be **first-call-correct against any of them** — the layer the others
> sit on top of.

## What This Skill Is For

Use this skill the moment an agent has to call a **Solana or crypto API it has
not already memorized** — and you want the **first** call to be the right one, not
the third after two 400s.

The problem is not that the docs are missing. It's that docs are written **for
humans**: prose, examples scattered across tabs, the auth handshake assumed, the
units implied. An agent reading them one-shot picks the wrong method, forgets the
key, sends a UI amount where atomic units are required, or PUTs a field the API
wants in the query string. Each miss is a failed call, a retry, a burned credit.

This skill gives the agent a **repeatable procedure** for turning any such API
surface into a correct call. Four jobs:

### The four jobs

| # | Job | The question it answers |
|---|---|---|
| 1 | **Discovery** | Of the hundreds of methods/endpoints, *which one* answers this intent? |
| 2 | **Access & Auth** | What credential goes *where* (URL? header? body?), and what scope does it need? |
| 3 | **First-call-correct** | What is the *exact* request shape — path vs query vs body, value units, idempotency keys, enums? |
| 4 | **Drift** | The API changed. How do I *re-comprehend* it instead of hand-patching one call? |

Get these four right and the first call lands. Get any one wrong and it doesn't.

## How to use it (routing)

Pick the job you're on; load only the file you need (progressive, token-efficient):

| You want to… | Read |
|---|---|
| Pick the right call among many (intent → endpoint) | [discovery.md](discovery.md) |
| Inject the key/header/scope the docs don't explain | [access-and-auth.md](access-and-auth.md) |
| Get the request shape right the first time | [first-call-correct.md](first-call-correct.md) |
| Re-comprehend an API that changed (don't hand-patch) | [drift.md](drift.md) |
| Auto-generate first-call-correct tools from any OpenAPI | [gecko-surf-power-path.md](gecko-surf-power-path.md) |

### Marquee playbooks (real APIs, real gotchas)

Worked examples that apply the four jobs to APIs agents get wrong today. Each has
the concrete **❌ the call an agent gets wrong → ✅ the correct first call**:

| API | The gotcha it teaches | Read |
|---|---|---|
| **Helius** (RPC + DAS) | DAS methods take a *named object*, not positional array; key lives in the URL | [apis/helius.md](apis/helius.md) |
| **Jupiter** (quote → swap) | `amount` is atomic base units; `slippageBps` is bps; POST the *whole* quote | [apis/jupiter.md](apis/jupiter.md) |
| **CLMM** (Orca / Raydium / Meteora) | Pass the *pool/position* pubkey, not a token mint; a tick is not a price | [apis/clmm.md](apis/clmm.md) |

This skill also ships:
- **Command** — [`/comprehend-api`](../commands/comprehend-api.md): run the four-job
  procedure on a URL, an OpenAPI link, or a pasted doc, and emit a first-call-correct call.
- **Agent** — [`api-comprehension-engineer`](../agents/api-comprehension-engineer.md):
  a specialist that takes an unfamiliar API and an intent and returns the correct first call.
- **Rule** — [`first-call`](../rules/first-call.md): before calling an unfamiliar API,
  run discovery → access → shape; never brute-force retry on a 4xx.

## The spine: the four-job procedure

This is the generalizable method. The marquee files just apply it.

### 1. Discovery — pick the right call

Don't grep the docs for a keyword and call the first hit. **Shape the intent into
the API's vocabulary first.**

- State the intent as *inputs you have → output you want* ("I have an owner
  wallet → I want its NFTs").
- Map it to the API's **resource + verb**, not its marketing name. "Get NFTs" may
  live under `getAssetsByOwner` (DAS), not a `/nfts` route.
- When several candidates match, prefer the one whose **required params you can
  actually supply** and whose **response contains the field you need**. A method
  you can't fill the inputs for is the wrong method.
- Read [discovery.md](discovery.md) for the ranking heuristics.

### 2. Access & Auth — the handshake the spec omits

The single most common reason a *correctly-shaped* call fails is auth placed
wrong. Specs rarely say *where* the credential goes.

- Find **where** the credential lives: URL query param (Helius `?api-key=`),
  header (`Authorization: Bearer`, `x-api-key`), or body. The location is
  API-specific and frequently undocumented in the operation itself.
- Find the **scope/tier**: free vs keyed host, read vs write scope, mainnet vs
  devnet base URL. Calling the wrong host with a valid key still fails.
- **Never log or echo the key.** Inject at call time; keep it out of the tool def
  and out of error messages.
- Read [access-and-auth.md](access-and-auth.md).

### 3. First-call-correct — the exact shape

This is where one-shot agents bleed. The same value belongs in different places
and different units per API.

- **Placement:** is each value a path segment, a query param, or a body field?
  Mixing these is the classic 400.
- **Units:** atomic/base units vs UI decimals (1 SOL = 1,000,000,000 lamports;
  USDC has 6 decimals), basis points vs percent (50 bps = 0.5%). Wrong units
  *succeed* and lose money — worse than a 400.
- **Required-but-implicit:** idempotency keys, a full nested object the API wants
  echoed back (Jupiter's whole `quoteResponse`), enum values that must match exactly.
- Read [first-call-correct.md](first-call-correct.md).

### 4. Drift — re-comprehend, don't hand-patch

APIs move: a version bumps, a host changes (Jupiter's `quote-api.jup.ag/v6` →
`lite-api.jup.ag/swap/v1`), a field is renamed. The wrong fix is to patch the one
call that broke.

- Detect drift from the **failure signature** (new 404 on a path that worked, a
  field suddenly `null`, a deprecation header).
- **Re-run discovery + shape** against the current spec/docs rather than editing a
  frozen request by hand. The whole surface may have shifted, not one field.
- Pin a version when the API offers one; treat an unpinned base URL as a drift risk.
- Read [drift.md](drift.md).

## The power-path (when there's no hand-written file)

For an API not covered by a marquee file, don't hand-read the docs — **comprehend
it mechanically**. `gecko-surf` is the open-source engine (MIT, on PyPI) that turns
any OpenAPI 3.x spec into first-call-correct, question-shaped agent tools (auth
hidden, units and placement resolved) and serves them over MCP:

```bash
pip install "gecko-surf[serve]"
```

Point it at the API's OpenAPI URL and it emits the tools the agent calls directly.
See [gecko-surf-power-path.md](gecko-surf-power-path.md). PyPI:
https://pypi.org/project/gecko-surf/ · source: https://github.com/GeckoVision/gecko-surf

## The one thing to remember

A failed first call is almost never "the API is broken." It's one of four
fixable misses: **wrong method** (discovery), **key in the wrong place**
(access), **wrong shape/units** (first-call-correct), or **the API moved**
(drift). Diagnose which one before you retry — brute-forcing a 4xx burns credits
and never converges.

## Provider

Built by **GeckoVision** (geckovision.tech) — the API-comprehension company. The
engine, [`gecko-surf`](https://github.com/GeckoVision/gecko-surf), makes any
OpenAPI agent-usable; this skill is the hand-tuned Solana/crypto front end for it.
GeckoVision also ships [`solana-token-safety-skill`](https://github.com/GeckoVision/solana-token-safety-skill)
over a live Gecko oracle.
