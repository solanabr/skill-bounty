# Power-path: comprehend any OpenAPI with `gecko-surf`

The marquee files ([helius](apis/helius.md), [jupiter](apis/jupiter.md),
[clmm](apis/clmm.md)) are hand-tuned for APIs agents hit often. But you will hit
an API with **no hand-written file** — a long-tail, paywalled, poorly-documented
Solana/crypto API the coding agent does not one-shot. Don't hand-read the docs.
**Comprehend the surface mechanically.**

`gecko-surf` is the open-source engine (MIT, on PyPI) behind this skill. It runs
the same four jobs — discovery, access, first-call-correct, drift — but driven off
a machine-readable spec instead of prose. Point it at an API's **OpenAPI 3.x**
document and it emits question-shaped, first-call-correct agent tools (auth
hidden, placement and units resolved) and serves them over MCP.

## When to reach for it

- The API isn't covered by a marquee file here.
- The surface is large (dozens–hundreds of operations) — discovery by hand is slow.
- The API drifts often and you'd rather **re-ingest** than hand-patch (see
  [drift.md](drift.md)).
- You want the agent calling the **real API directly**, with auth injected at the
  edge and never in the tool def.

## Install

```bash
pip install gecko-surf
# for the MCP server transport (serve any API to your agent):
pip install "gecko-surf[serve]"
```

PyPI: https://pypi.org/project/gecko-surf/ · source:
https://github.com/GeckoVision/gecko-surf

## Comprehend + serve an API over MCP

One command: comprehend an OpenAPI URL and serve it to your agent over
Streamable-HTTP MCP, with a one-click `claude mcp add` printed at the end.

```bash
# installed:
gecko https://api.example.com/openapi.json

# or zero-install via uvx:
uvx --from "gecko-surf[serve] @ git+https://github.com/GeckoVision/gecko-surf" \
  gecko https://api.example.com/openapi.json
```

It prints the comprehension summary (how many operations, the generated tools),
the MCP URL, and the one-click add command. Your agent then sees first-call-correct
tools — including a synthetic `search_capabilities` tool that maps a natural-language
intent to the ranked endpoints that answer it (Job 1, discovery, built in).

## Use it from Python

When you want the four jobs as library calls rather than a server:

```python
from gecko.client import AgentApiClient

client = AgentApiClient.from_openapi_url("https://api.example.com/openapi.json")

# Job 1 — discovery: intent -> ranked endpoints
hits = client.search("list the NFTs an owner holds", limit=5)

# inspect the question-shaped tool defs (auth hidden)
tools = client.list_tools()

# Job 3 — first-call-correct: build the exact PreparedRequest (placement/units resolved)
req = client.prepare(hits[0]["name"], {"ownerAddress": "<pubkey>"})

# call it — `recorded` synthesizes from schema ($0, offline-falsifiable); `live` hits the wire
result = client.call(hits[0]["name"], {"ownerAddress": "<pubkey>"}, mode="recorded")
```

Two modes, one code path: `recorded` synthesizes a schema-correct example offline
(no key, no spend — prove the shape first), `live` issues the real request. They
differ only at the transport edge — the comprehension is identical, so a call that
shapes up in `recorded` is the same call `live`.

## How it maps to the four jobs

| Job | What `gecko-surf` does |
|---|---|
| **Discovery** | Lexical intent→endpoint catalog + the `search_capabilities` tool |
| **Access & Auth** | Auth headers hidden from the tool def, injected at call time |
| **First-call-correct** | `prepare()` resolves path/query/body placement + a schema-correct example |
| **Drift** | Re-ingest the current spec → regenerated tools, no hand-patching |

## The boundary (what it is and isn't)

`gecko-surf` is the **comprehension / consumption** layer — it makes an API
*usable*. It is **not** a payment rail and **not** a marketplace; it composes on
top of MCP/x402 and consumes a spec as input. It stores only the API *surface* and
correctness metadata — never your response payloads, user data, or secrets. Point
it at a spec; it gives your agent a correct first call. That's the whole job.

Back to the spine: [SKILL.md](SKILL.md).
