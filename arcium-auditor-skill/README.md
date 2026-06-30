# arcium-auditor

A security-audit skill for **Arcium** programs — encrypted Solana apps where state
and inputs stay private through MPC/FHE. Drop it into any Claude Code / Codex /
OpenAI-compatible coding agent and it audits the vulnerability classes that generic
Solana/Anchor auditors structurally miss.

## The problem it solves

Every existing Solana audit skill (Trail of Bits, FrankCastle, QEDGen, and the
generic "review my program" skills) reads the Anchor accounts and stops there. But
an **Arcium MXE has a second execution surface** — Arcis circuits — and a *queue →
MPC → callback* round-trip whose entire security model is **invisible at the Anchor
layer**:

- the callback that moves funds is invoked **permissionlessly by the cluster**, so
  its account constraints can't be trusted — the trust root is the *queue* ix;
- arguments are wired to circuits by a positional, **untyped `ArgBuilder`** chain;
- persisted ciphertext is read from a **hardcoded byte-offset** with nothing
  enforcing it against the struct layout;
- circuit arithmetic **wraps silently — MPC has no panics, no `checked_*`, no
  revert**;
- ciphertext is **unauthenticated input** — crediting funds from it is forgeable.

A general auditor doesn't know any of this exists, so it reports none of it. This
skill encodes 9 Arcium-specific checks (plus supporting checks) distilled from
real-world audit experience on a confidential prediction-market program, with
detect-recipes, severities, vulnerable-vs-fixed snippets, a worked mini-audit, and a
report template.

## What's inside

```
skill/
  SKILL.md                  # entry point: trust model + 9-check summary + Intent Router
  agents/openai.yaml        # OpenAI-compatible interface descriptor
  references/
    methodology.md          # audit lifecycle: recon → per-computation → test-gap → report
    audit-checklist.md      # the 9 checks: what / why-Arcium / detect / severity
    callback-trust-model.md # queue→callback trust chain, verify_output, three-way ordering
    vuln-classes.md         # deep dives with vulnerable vs fixed code
    circuit-pitfalls.md     # Arcis: overflow, underflow, reveal, nonce/first_bet, type limits
    report-template.md      # auditor report skeleton + severity rubric
  examples/sample-audit.md  # worked end-to-end mini-audit
  evals/evals.json          # 6 prompt/expectation evals (incl. a false-positive control)
  mcp.json                  # bundles the Arcium docs MCP server for live API checks
```

It is **progressive / token-efficient**: SKILL.md keeps only the evergreen trust
model and the 9-check summary inline, and routes to deep `references/*.md#anchor`
slices via an Intent Router table — so the agent loads only the section it needs.

## The 9 checks

1. ArgBuilder order/type fidelity — chain mirrors the circuit signature + `Enc<>` encoding
2. `.account(pda, offset, size)` byte-offset matches the live struct layout
3. Callback identity trust root — value-bearing accounts constrained + signer-gated at queue time
4. Three-way ordering — `CallbackAccount` slice ↔ `callback_ix(&[...])` ↔ struct fields
5. Abort-path lock clearing — every callback error path clears locks and returns `Ok`
6. In-circuit overflow/underflow — u128 intermediates + manual guards (no MPC panic)
7. Plaintext↔ciphertext binding — fund-controlling values never trusted from ciphertext
8. Nonce/`first_bet` retry init — keyed off `mxe_nonce == 0`, not a pre-MPC counter
9. Rent-exempt floor on vault-draining callback transfers

Plus: `verify_output` presence, comp-def supply-chain pinning, oracle feed-id +
staleness, macro-string consistency, BPF stack-frame, Arcis type limits.

## Proven against a real program

This isn't a toy spec — the checks were distilled from, and dogfooded against, a
production confidential parimutuel prediction market (Arcium MXE). Running the
9-check pass over its `claim_payout` / `compute_payout` trio:

| # | Check | Result |
|---|-------|--------|
| 1 | ArgBuilder fidelity | ✅ `.x25519_pubkey().plaintext_u128(nonce).encrypted_u64(amt).encrypted_u8(side)…` mirrors the circuit signature; 2 ciphertext scalars = 2 encrypted calls |
| 2 | `.account()` offset | ✅ N/A here (pools passed as revealed plaintext) |
| 3 | Callback trust root | ✅ **not a finding** — bare callback accounts, but queue side binds `position` PDA + `constraint = position.user == user.key()` + `user: Signer` |
| 4 | Three-way ordering | ✅ tuple ↔ `callback_ix(&[…])` ↔ struct fields all aligned |
| 5 | Abort-path lock clear | ✅ `match verify_output { Err => { claim_in_progress=false; return Ok(()) } }` |
| 6 | Overflow/underflow | ✅ `((amt as u128 * total as u128)/winning as u128) as u64` + zero-pool guard |
| 7 | Ciphertext fund binding | ✅ payout from encrypted amount that was bound to plaintext `net_bet` at place time, capped at `total_pool` |
| 8 | Nonce/first_bet | ✅ N/A (no init branch in claim) |
| 9 | Rent floor | ✅ `actual = min(payout, vault − rent_exempt, total_pool)` |

**The key result is the ✅ on check 3.** The skill correctly identified the bare
callback accounts as the *intended* Arcium pattern (identity bound at queue time) —
**not** a false-positive finding. Distinguishing a defended pattern from a real bug
is exactly the discipline a generic auditor lacks, and what this skill enforces
(see eval #4). It also surfaced one genuine *Info*-level note — the rent-floor cap
can silently truncate later claimants in a drained vault — without inflating it to a
false High.

## Install

**One-liner** (clone + install in one shot):

```bash
git clone https://github.com/dharminnagar/arcium-auditor-skill && \
  ./arcium-auditor-skill/install.sh
```

**Or step by step:**

```bash
git clone https://github.com/dharminnagar/arcium-auditor-skill
cd arcium-auditor-skill
./install.sh            # symlink skill/ into ~/.claude/skills + ~/.agents/skills
./install.sh --copy     # copy instead of symlink (use if you don't want a live link)
./install.sh --dry-run  # preview, change nothing
```

`install.sh` installs into whichever of `~/.claude/skills/` (Claude Code) and
`~/.agents/skills/` (the kit's canonical store) already exists, and skips a target
that's already present so it never clobbers an existing skill. No build step, no
dependencies — it's plain markdown + a bundled `mcp.json`.

Then invoke it in your agent: *"audit my Arcium program"*, *"review my Arcis
circuit"*, *"is my MPC callback safe"*, *"Arcium security review"*.

## Scope

**Use for:** auditing Arcium MXEs (confidential DeFi, dark pools, sealed-bid
auctions, encrypted voting, hidden-state games).
**Skip for:** plain Anchor/Solana programs with no encrypted compute (use a generic
auditor); *building* Arcium apps or debugging your own broken circuit (use the
[`arcium`](https://github.com/arcium-hq) build skill — this one audits, that one
builds, and they hand off to each other).

Targets Arcium v0.10.x–v0.11.x (Anchor 1.x, Solana 3.x). API signatures shift across
versions; the bundled MCP docs server is used for live confirmation.

## License

MIT — see [LICENSE](LICENSE). Built for the Solana AI Kit skill bounty.
