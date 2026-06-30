---
name: arcium-auditor
description: >
  Security-audit encrypted Solana programs built with Arcium (MPC/FHE) — the
  vulnerability classes generic Solana/Anchor auditors miss because they do not
  model the queue→callback trust boundary, ArgBuilder wire encoding, hardcoded
  ciphertext byte-offsets, or in-circuit overflow with no panics. Use when you
  "audit my Arcium program", "review my Arcis circuit", "is my MPC callback
  safe", "check ArgBuilder ordering", "Arcium security review", "audit an MXE",
  "review queue_computation / arcium_callback", "find bugs in encrypted-ixs",
  or want an auditor report for a confidential DeFi / dark pool / sealed-bid /
  encrypted-voting program. SKIP: plain Anchor/Solana programs with no encrypted
  compute (use a generic Solana auditor); BUILDING new Arcium apps or debugging
  your own broken circuit (use the `arcium` skill); MPC theory not tied to
  Arcium; Token-2022 confidential transfers.
license: MIT
compatibility: Bundled mcp.json configures the Arcium docs MCP server for live API checks.
metadata:
  author: dharminnagar
  version: "1.0"
---

# Arcium Auditor

Security review for **Arcium MXEs** — Solana programs whose state and inputs stay
encrypted through MPC. A normal Solana auditor reads the Anchor accounts and stops.
Arcium adds a second execution surface (Arcis circuits) and a *queue → MPC →
callback* round-trip whose security model is invisible at the Anchor layer. This
skill targets exactly that delta.

> **Targets Arcium v0.10.x–v0.11.x** (Anchor 1.x, Solana 3.x). Macro/helper names
> shift across versions (`init_comp_def` → `init_computation_def`); confirm exact
> signatures via the MCP docs server before flagging an API mismatch.

**MCP tools** (live API/version checks): `search_arcium_docs` → page path, then
`query_docs_filesystem_arcium_docs` (`cat <path>.mdx`). No MCP? Fallback:
[`docs.arcium.com/llms-full.txt`](https://docs.arcium.com/llms-full.txt).

## The Trust Model (read this first — everything below follows from it)

Five invariants. Most Arcium-specific vulns are a violation of one:

1. **The queue instruction is the only trust root.** Account identity, PDA seeds,
   signer gating, and `constraint =` checks must all live on the *queue* accounts.
2. **The callback is untrusted by its own struct.** Callback structs declare
   value-bearing accounts (`user`, `vault`, `position`) as bare `#[account(mut)]`
   / `UncheckedAccount` — no seeds, no signer. Their identity is only as good as
   what the queue handler bound into `callback_ix(&[...])`.
3. **`verify_output(&cluster, &computation)` is the authenticity gate.** Without
   it, anyone can forge MPC results. Every `#[arcium_callback]` must call it.
4. **Ciphertext is never verified.** A value carried in ciphertext can be a lie;
   any value that moves funds must be bound to an on-chain plaintext/transfer.
5. **MPC has no panics.** No overflow trap, no `require!`, no revert inside a
   circuit. Overflow wraps silently; divide-by-zero must be designed out.

## The 9 Checks (summary — deep dives via the Intent Router)

| # | Check | Class | Severity |
|---|-------|-------|----------|
| 1 | ArgBuilder call order/type mirrors circuit signature + `Enc<>` wire encoding | silent-failure | High |
| 2 | `.account(pda, OFFSET, SIZE)` byte-offset matches live struct layout | silent corruption | High |
| 3 | Every value-bearing callback account was constrained + signer-gated at queue time | auth bypass | Critical |
| 4 | Three-way order: `CallbackAccount` slice ↔ `callback_ix(&[...])` ↔ callback struct fields | fund misroute | Critical |
| 5 | Every `#[arcium_callback]` error path clears all locks and returns `Ok` | fund/lock strand | High |
| 6 | Circuit math uses u128 intermediates + manual `if a >= b` guards (no MPC panic) | overflow/underflow | High |
| 7 | Fund-controlling values bound to on-chain plaintext, never trusted from ciphertext | value forgery | Critical |
| 8 | `first_bet`/state-init keyed off `mxe_nonce == 0`, not a pre-MPC counter | retry corruption | High |
| 9 | Vault-draining callback transfers preserve the rent-exempt floor | liveness/strand | Medium |
| + | `verify_output` present; comp-def circuit-hash/IPFS pinned; oracle feed-id + staleness | various | High |

## Intent Router

Identify what you're reviewing, read the linked slice, then report findings using
`report-template.md`. For volatile API signatures, query the MCP docs server.

| Intent | Read | MCP Query |
|--------|------|-----------|
| Run a full audit (where to start, what order) | [methodology.md](references/methodology.md) | — |
| The 9 checks with detect-recipes + severities | [audit-checklist.md](references/audit-checklist.md) | — |
| Reviewing a callback / queue handler | [callback-trust-model.md](references/callback-trust-model.md) | "queue_computation callback_ix" |
| ArgBuilder ordering / `.account()` offset | [vuln-classes.md — ArgBuilder & Offset](references/vuln-classes.md#1-argbuilder-orderingtype-fidelity) | "ArgBuilder encrypted plaintext account offset" |
| `verify_output` / forged-result risk | [vuln-classes.md — Forged Output](references/vuln-classes.md#5-missing-verify_output-forged-mpc-results) | "verify_output SignedComputationOutputs" |
| Circuit math looks risky (overflow/div) | [circuit-pitfalls.md — Overflow](references/circuit-pitfalls.md#overflow--underflow) | "arcis u128 overflow" |
| Nonce / `first_bet` / retry state-init | [circuit-pitfalls.md — Nonce & first_bet](references/circuit-pitfalls.md#nonce--first_bet-state-init) | "RescueCipher nonce mxe state" |
| `.reveal()` leakage / declassification | [circuit-pitfalls.md — Reveal Boundary](references/circuit-pitfalls.md#reveal-boundary) | "reveal from_arcis declassify" |
| Comp-def supply chain (circuit hash, IPFS) | [vuln-classes.md — Supply Chain](references/vuln-classes.md#7-comp-def-supply-chain) | "circuit_hash CircuitSource OffChain" |
| Lock-strand / liveness / rent floor | [vuln-classes.md — Lock Strand](references/vuln-classes.md#4-abort-path-lock-strand) | — |
| A worked end-to-end mini-audit | [examples/sample-audit.md](examples/sample-audit.md) | — |
| Write the report | [report-template.md](references/report-template.md) | — |
| Suggest the fix after a finding | hand off to the `arcium` build skill | — |

## How to Run (short form)

1. **Recon** — list every `#[instruction]` circuit fn; map each to its
   init/queue/callback trio. Any circuit fn missing a callback, or a callback
   without `verify_output`, is an immediate finding.
2. **Per computation**, walk checks 1–9 against that trio (queue handler →
   circuit → callback). Use `audit-checklist.md` as the line-by-line gate.
3. **Test-gap pass** — read the program's test suite; absence of a double-claim /
   vault-drain / overflow-boundary test is a reportable gap, not just a code smell.
4. **Report** — write findings with `report-template.md`; hand remediation to the
   `arcium` skill.

Severity is **value-at-risk × reachability**, not surface novelty. A bare callback
account (check 3) that *was* correctly bound at queue time is **not** a finding —
it is the intended pattern. Confirm the queue binding before reporting.

## Resources

- [methodology.md](references/methodology.md) — audit lifecycle, recon → report
- [audit-checklist.md](references/audit-checklist.md) — the 9 checks: what / why-Arcium / detect / severity
- [callback-trust-model.md](references/callback-trust-model.md) — queue→callback trust chain, `verify_output`, three-way ordering
- [vuln-classes.md](references/vuln-classes.md) — deep dives with vulnerable vs fixed snippets
- [circuit-pitfalls.md](references/circuit-pitfalls.md) — Arcis: overflow, underflow, reveal, nonce/first_bet, type limits
- [report-template.md](references/report-template.md) — auditor report skeleton + severity rubric
- [examples/sample-audit.md](examples/sample-audit.md) — worked mini-audit
- **Build/fix guidance**: the `arcium` skill (this one audits; that one builds)
- **MCP / docs**: [docs.arcium.com/mcp](https://docs.arcium.com/mcp) · [llms-full.txt](https://docs.arcium.com/llms-full.txt)
