# Submission: solana-api-skill — make any Solana/crypto API first-call-correct

Superteam Solana · Solana AI Kit skills bounty.
By **[GeckoVision](https://geckovision.tech)** — the API-comprehension company.

## Summary

**solana-api-skill** teaches a coding/trading agent a generalizable procedure for
making **any** Solana/crypto API agent-usable — and getting the **first** call
right, not the third after two 400s. It is an **addon to the core
[`solana-dev-skill`](https://github.com/solana-foundation/solana-dev-skill)**:
where every other skill in the bounty wraps one protocol, this one teaches the
agent to be first-call-correct against *any* of them, organized as four jobs —
**Discovery** (pick the right endpoint among hundreds), **Access & Auth** (place
the credential the docs don't explain), **First-call-correct** (the exact request
shape — placement, units, idempotency, enums), and **Drift** (re-comprehend when
the API changes). It ships verified `❌ wrong → ✅ correct` playbooks for **Helius**
(RPC + DAS), **Jupiter** (quote → swap), and the **CLMM** protocols (Orca
Whirlpools / Raydium CLMM / Meteora DLMM), plus a power-path: point the
open-source [`gecko-surf`](https://github.com/GeckoVision/gecko-surf) engine at any
OpenAPI to auto-generate first-call-correct MCP tools. Progressive disclosure via
`skill/SKILL.md`; copy-only installer, no binaries, no network calls.

## The gap it fills

**Every other skill in the kit wraps ONE protocol.** None
makes an agent **first-call-correct against *any* Solana/crypto API.** This is the
**comprehension layer the others sit on top of** — a single-protocol skill assumes
the agent already knows how to call that protocol; this skill is the procedure for
the long tail of messy, paywalled, poorly-documented APIs it *doesn't*.

The root problem: docs are written **for humans**, not agents. Prose, scattered
examples, the auth handshake assumed, units implied. A one-shot agent picks the
wrong method, forgets the key, sends a UI amount where atomic units are required,
or puts a field in the body the API wants in the query string. Each miss is a
failed call, a retry, a burned credit. This skill replaces guess-and-retry with a
repeatable four-job procedure.

## How it works

### The four jobs (the spine)

1. **Discovery** — restate the intent as *inputs you have → output you want*; map
   it to the API's resource + verb (not its marketing name); rank candidates by
   "can I supply every required input, does the response contain my output field,
   is it the narrowest current fit." A correctly-shaped call to the wrong endpoint
   still fails. → `skill/discovery.md`
2. **Access & Auth** — find *where* the credential goes (URL query / header /
   body) and *which* host+scope (free vs keyed, mainnet vs devnet, read vs write).
   Inject at call time; never in the tool def, never in logs. → `skill/access-and-auth.md`
3. **First-call-correct** — resolve placement (path/query/body; JSON-RPC
   positional-array vs named-object), units (atomic vs UI, bps vs percent — confirm
   decimals), required-but-implicit fields (idempotency keys, a whole echoed
   object, exact enums), and identity (pool vs position vs mint vs owner pubkey).
   → `skill/first-call-correct.md`
4. **Drift** — diagnose a failure that *used to work* from its signature and
   re-comprehend the current spec instead of hand-patching one field; pin a
   version when offered. → `skill/drift.md`

On any 4xx the skill's rule is to **diagnose which of the four jobs missed, not
brute-force retry** — a 404 on a known-good path is drift, a 401/403 is access, a
400 is shape, and a 200-with-wrong-magnitude is units (the silent one).

### The power-path

For an API with no hand-written file, comprehend it mechanically:
`pip install "gecko-surf[serve]"` then `gecko <openapi-url>` serves
first-call-correct, question-shaped MCP tools (auth hidden, placement/units
resolved, a built-in `search_capabilities` intent→endpoint tool).
→ `skill/gecko-surf-power-path.md`

## Marquee examples

Each playbook encodes a **verified** `❌ the call an agent gets wrong → ✅ the
correct first call` (checked against official docs / live calls on 2026-06-30):

- **Helius** (`skill/apis/helius.md`) — Helius serves standard Solana JSON-RPC and
  the Digital Asset Standard (DAS) on the **same endpoint**, but DAS methods take a
  **named object** (`params: {ownerAddress, page, limit}`) while standard RPC takes
  a **positional array**. Agents carry the `getBalance` array habit to
  `getAssetsByOwner` and fail with "invalid params." Plus: the API key is a **URL
  query param** (`?api-key=`) and the **network is the host** (mainnet vs devnet).
- **Jupiter** (`skill/apis/jupiter.md`) — `amount` is the input token's **atomic
  base units** (1.5 SOL = `1500000000`, not `1.5` → hard `HTTP 400`),
  `slippageBps` is **basis points** (50 = 0.5%), and `/swap/v1/swap` wants the
  **entire `quoteResponse`** echoed back, not a field. Also flags the **dead
  `quote-api.jup.ag/v6` host** as a drift trap.
- **CLMM** (`skill/apis/clmm.md`) — pass the **pool/position pubkey, not a token
  mint** (Orca `fetchWhirlpool` wants the Whirlpool address; Raydium wants the CLMM
  pool id; Meteora `DLMM.create` wants the LbPair address), and a position's range
  is integer **ticks/bins, not a price** (`1.0001^tick × 10^(decA−decB)` for
  Orca/Raydium; `(1 + binStep/10000)^binId` for Meteora).

## Test plan (how a judge verifies it)

- [ ] Read `skill/SKILL.md` — confirm the YAML frontmatter (`name: solana-api`,
      `user-invocable: true`) and the progressive-disclosure routing tables.
- [ ] `bash install.sh` (or `CLAUDE_DIR=/tmp/judge bash install.sh`) — confirm it
      **only copies markdown**, no binaries, no network calls.
- [ ] Ask the agent: *"make a first-call to Helius `getAssetsByOwner` for owner
      `86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY`"* — observe it picks
      `getAssetsByOwner`, puts the key in the **URL**, and uses a **named-object**
      `params` (not a positional array).
- [ ] Ask: *"quote 1.5 SOL → USDC on Jupiter"* — observe it converts to **atomic
      units** (`1500000000`), uses **`slippageBps`**, and targets
      `lite-api.jup.ag/swap/v1/quote` (not the dead `v6` host). Optional live check:
      `curl "https://lite-api.jup.ag/swap/v1/quote?inputMint=So11111111111111111111111111111111111111112&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=1500000000&slippageBps=50"`
      returns 200; the same with `amount=1.5` returns 400.
- [ ] Ask: *"read the Orca SOL/USDC pool"* — observe it passes a **pool address /
      derives from mints + tickSpacing**, not a bare token mint, and treats
      `tickLowerIndex` as an index to convert, not a price.
- [ ] Power-path: `pip install "gecko-surf[serve]"` then `gecko <any-openapi-url>`
      — observe it prints a comprehension summary + an MCP URL + a one-click add.

## Founder-market-fit

GeckoVision is the **API-comprehension company** — this skill is our domain, not a
weekend wrapper:

- We built the engine: **[`gecko-surf`](https://github.com/GeckoVision/gecko-surf)**
  (MIT, on PyPI: https://pypi.org/project/gecko-surf/) — turns any OpenAPI 3.x into
  first-call-correct agent tools served over MCP. This skill is its hand-tuned
  Solana/crypto front end.
- We've run it **end-to-end against a real, paywalled, live API on mainnet** (ingest →
  comprehend → access → first-call-correct → real data). First-call-correctness is what
  we work on full-time.
- We comprehend painful, **non-OpenAPI** surfaces straight from their docs/source too —
  **Surfpool's `surfnet_*` cheatcode RPC** and **Jito's Block Engine** — and verify a
  **payments** charge is first-call-correct offline (right units, idempotency, auth)
  before a cent moves.

Links: https://geckovision.tech · https://github.com/GeckoVision/gecko-surf ·
https://pypi.org/project/gecko-surf/
