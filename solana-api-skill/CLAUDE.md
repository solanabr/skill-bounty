# CLAUDE.md — solana-api-skill

Context for any agent working *in this repo*. (The skill itself, for end users, is
`skill/SKILL.md`.)

## What this is

A standalone, MIT-licensed skill for the Solana AI Kit: the **comprehension layer**
that makes any Solana/crypto API **first-call-correct**. An **addon to the core
[`solana-dev-skill`](https://github.com/solana-foundation/solana-dev-skill)** —
every other bounty skill teaches one protocol; this teaches the agent to call
*any* of them correctly the first time.

It ships **no executable logic of its own** beyond a copy-only `install.sh`. The
content is markdown the agent reads. The optional power-path delegates mechanical
comprehension to [`gecko-surf`](https://github.com/GeckoVision/gecko-surf) (MIT, on
PyPI), the engine GeckoVision built.

## Layout

```
skill/        SKILL.md (entry + routing) → the four-job spine:
              discovery, access-and-auth, first-call-correct, drift
              + gecko-surf-power-path (any OpenAPI -> MCP tools)
              + apis/ (helius, jupiter, clmm — verified ❌→✅ playbooks)
commands/     /comprehend-api <url> <intent>
agents/       api-comprehension-engineer (comprehension specialist persona)
rules/        first-call (opt-in: comprehend before the first call)
install.sh    copy-only installer · LICENSE (MIT) · README.md · SUBMISSION.md
VERSION · CHANGELOG.md
```

## Rules for editing

- **Accuracy over polish.** This is a public competition entry. Every API specific
  in `skill/apis/` must be verifiable against the official docs or a live call.
  Anything you can't verify firsthand gets a `<!-- VERIFY -->` marker, not an
  invented value. The current `<!-- VERIFY -->` items: Helius default DAS `limit`
  and the `getTransactionsForAddress` method name; Jupiter V2 `/order`+`/execute`
  details; Meteora `dlmm-api.meteora.ag/pair/all` live body.
- **The spine is generalizable; the apis/ files are instances.** Keep the four-job
  procedure in SKILL.md + the method files API-agnostic. Protocol-specific gotchas
  live only in `skill/apis/`.
- **No bloat, nothing opaque.** No binaries, no network calls in the installer (kit
  requirement). Markdown + a copy script only. The power-path `pip install` is the
  user's explicit, separate action.
- **Security.** Never put a real API key in an example — use `$HELIUS_API_KEY` /
  `$JUP_API_KEY` placeholders. The skill teaches *hiding* auth from the tool def
  and *redacting* it from logs; the repo must model that.
- **Keep it progressive.** SKILL.md routes; focused files load on demand. Don't
  inline everything into SKILL.md.
- **Stay in our lane.** This is the **comprehension/consumption** layer. It is NOT
  a payment rail and NOT a marketplace; it composes on top of MCP/x402 and consumes
  a spec as input. If an edit drifts toward either, stop.

## Provider

Built by [GeckoVision](https://geckovision.tech) — the API-comprehension company.
Engine: [`gecko-surf`](https://github.com/GeckoVision/gecko-surf) ·
https://pypi.org/project/gecko-surf/. Sibling skill:
[`solana-token-safety-skill`](https://github.com/GeckoVision/solana-token-safety-skill).
