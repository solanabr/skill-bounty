# Job 2 — Access & Auth: the handshake the spec omits

A perfectly-shaped request still fails if the credential is in the wrong place or
lacks scope. This is the job specs document worst: the operation tells you the
params, almost never *where the key goes* or *which host/scope it needs*.

## The mistake

Putting the key where the *last* API wanted it. Helius wants it in the **URL
query** (`?api-key=`); Jupiter's keyed tier wants it in a **header**
(`x-api-key`); some APIs want `Authorization: Bearer`. Reusing the wrong location
gives a `401`/`403` on an otherwise-correct call, and the agent wrongly concludes
the call shape is broken.

## The procedure

### 1. Locate the credential — URL vs header vs body

Three places a key can live. Find which, per API:

| Location | Looks like | Example |
|---|---|---|
| **URL query param** | `?api-key=KEY` appended to the base URL | Helius RPC |
| **Header** | `x-api-key: KEY` or `Authorization: Bearer KEY` | Jupiter keyed tier; most REST APIs |
| **Body** | a field in the JSON payload | rare; some legacy APIs |

If the docs don't say, check: a "getting started"/curl example almost always
shows the placement even when the per-endpoint reference doesn't. The placement
is a property of the **whole API**, not the one endpoint — find it once.

### 2. Locate the scope/tier — host and permission

A valid key against the wrong host or scope still fails:

- **Free vs keyed host.** Jupiter splits these: `lite-api.jup.ag` (free, no key)
  vs `api.jup.ag` (keyed). A key sent to the free host, or a free call to the
  keyed host, can both fail. Pick the host that matches your key.
- **Network base URL.** `mainnet.helius-rpc.com` vs `devnet.helius-rpc.com` — a
  mainnet key won't read devnet state and vice-versa. The network is in the host.
- **Read vs write scope.** Read keys can't submit; some tiers gate specific
  method families. Match the key's scope to the operation.

### 3. Inject at call time — never in the tool def, never in logs

This is a security non-negotiable, and it's also why agents leak keys:

- The **tool definition the agent reasons over must not contain the key.** The
  agent describes intent; the credential is injected at the transport edge. (This
  is exactly how `gecko-surf` builds tools — auth headers are hidden from the
  agent.)
- **Never echo the key in an error message or log line.** Redact before raising.
  A 401 should surface as "auth rejected for host X" — never paste the key.
- Read the key from the environment, not a literal. `.env`, not the source.

### 4. Verify with the cheapest authenticated call

Before the real call, confirm access with the smallest authenticated read the API
offers (a health route, `getHealth`, a tiny `limit=1` query). A cheap 200 proves
key + placement + host + scope all line up — then spend credits on the real call.

## Decision checklist

```
1. WHERE does the key go?     URL query · header · body  (find once, per API)
2. WHICH host/scope?          free vs keyed · mainnet vs devnet · read vs write
3. INJECTED safely?           not in the tool def, not in logs, read from env
4. PROVEN?                    one cheap authed call returns 200 first
```

Miss #1 → `401`. Miss #2 → `403` or empty/wrong-network results. Miss #3 → a
leaked key. Miss #4 → you find out on the expensive call.

## Worked examples

- Helius: key is a **URL query param** (`?api-key=`), and the **network is the
  host** (mainnet vs devnet) — [apis/helius.md](apis/helius.md).
- Jupiter: **free host needs no key** (`lite-api.jup.ag`); the keyed host
  (`api.jup.ag`) takes the key in a header — [apis/jupiter.md](apis/jupiter.md).
- CLMM SDKs: "auth" is really **RPC access** — the gotcha is the RPC endpoint and
  network, not an API key — [apis/clmm.md](apis/clmm.md).

Next: [first-call-correct.md](first-call-correct.md) — key in place, now get the shape exactly right.
