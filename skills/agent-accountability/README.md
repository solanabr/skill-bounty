# Agent Accountability Skill for Codex / Claude Code

> A Claude Code / Codex skill that gives autonomous Solana agents a **tamper-evident decision ledger
> with a devnet anchor path** and a **provable, outcome-grounded calibration score**. An addon to
> [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill), built for the
> [Solana AI Kit](https://github.com/solanabr/solana-ai-kit).

## Overview

Existing agent skills help you *build* and *secure* agents. None answer the question that matters once an
agent is live: **"Can I prove what my agent decided, why, and whether it's actually any good?"**

This skill packages the expert patterns to give an agent:

1. **A tamper-evident decision ledger** — each decision (conviction + inputs + rationale) is recorded
   *before* the agent acts, in an append-only hash chain. Editing any past entry breaks verification.
2. **An on-chain anchor path** — the chain head can be committed on-chain (SPL Memo demo; PDA/compressed
   for production), so history is tamper-evident against an immutable, timestamped transaction once a
   funded run produces the signature.
3. **Outcome-grounded calibration** — the agent's recorded convictions are scored against **real
   outcomes** (Jupiter Predict resolutions). The scoring engine supports **Brier score**,
   **edge over market**, and a rolling **Sharpe-style track record**; the committed live demo shows the
   real Brier path, while market-relative metrics remain `n/a` until decision-time market prices are
   captured before resolution.

It **extends** the core `solana-dev-skill` and delegates program/test/security fundamentals to it.

## What's Included

### Accountability skills (this addon)

| File | Purpose |
|------|---------|
| [verdict-and-chain.md](skill/verdict-and-chain.md) | Verdict schema, canonical JSON, hash chain, verify, reversal |
| [calibration-scoring.md](skill/calibration-scoring.md) | Brier, edge-over-market, Sharpe, reliability bins |
| [jupiter-predict-adapter.md](skill/jupiter-predict-adapter.md) | REST endpoints, price→probability, geo-block, capture |
| [onchain-anchor.md](skill/onchain-anchor.md) | SPL Memo demo + PDA/compressed production paths |
| [integrations.md](skill/integrations.md) | MCP read tool, reversal, x402 pay-per-verify, reputation attestation (shipped); on-chain registry push (roadmap) |
| [security.md](skill/security.md) | Threat model — what is and isn't proven |
| [resources.md](skill/resources.md) | Verified links and pinned versions |

### Core skills (from solana-dev-skill)

Installed alongside this addon by `install.sh` / `install-custom.sh`: Anchor / Pinocchio programs,
frontend, testing (LiteSVM/Mollusk), and program security. The core skill is fetched during install so
this repository can be cloned normally without nested submodules.

### Runnable reference implementation

| Module | What it is |
|--------|-----------|
| `src/canonical.ts`, `src/ledger.ts` | Deterministic JSON + hash-chained ledger (pure) |
| `src/calibration.ts` | Calibration scoring engine (pure, no network) |
| `src/jupiter.ts` | Jupiter Predict adapter + provenance-stamped capture |
| `src/anchor.ts` | On-chain anchor via `@solana/kit` + SPL Memo |
| `src/mcp-server.ts` | Read-only MCP server (`verify_chain`, `score_calibration`) |
| `src/x402-server.ts` | x402 pay-per-verify HTTP server (`x402-solana@2.0.4`, **optional dep, lazy-loaded**) |
| `src/attestation.ts` | Self-hashed reputation attestation (registry-ready evidence) |

## Installation

### Recommended: Custom Install

```bash
git clone https://github.com/Jennycruzy/agent-accountability-skill
cd agent-accountability-skill
./install-custom.sh
```

Detects an existing `solana-dev` core skill, offers to install it if missing, and lets you choose
Codex personal (`${CODEX_HOME:-~/.codex}/skills`), Claude personal (`~/.claude/skills`), project
(`./.codex/skills`), or custom scope.

### Standard Install (Automation)

```bash
./install.sh -y
```

Installs both `solana-dev` (core) and `agent-accountability` to `${CODEX_HOME:-~/.codex}/skills`.
Use `./install.sh --claude -y` for the Claude Code install path and `CLAUDE.md` copy.

### Install Comparison

| | `install.sh` | `install-custom.sh` |
|--|--------------|---------------------|
| Location | `${CODEX_HOME:-~/.codex}/skills` by default; `--claude` supported | Codex / Claude / project / custom path |
| Core skill | always installs | detects, then offers |
| Prompts | `-y` to skip | interactive |

### If You Already Have solana-dev-skill

`install-custom.sh` finds it in Codex, Claude, project, or legacy locations and installs only this addon.

### Running the reference implementation

```bash
npm install          # Node >= 20.18.0
npm test             # 33 tests: canonical JSON, hash chain + tamper detection, calibration, x402
npm run verify-chain # builds a chain, verifies it, tampers, shows detection
npm run score        # calibration report over REAL captured Jupiter Predict outcomes
npm run capture-market -- --prices examples/score-a-real-market/fixtures/captured-prices.json
                    # capture real OPEN-market prices for future edge/Sharpe once those markets resolve
npm run attest       # ledger -> verify -> score (real outcomes) -> self-hashed reputation attestation
npm run prepare-anchor-key
                    # create/reuse a gitignored devnet fee-payer key and print the address to fund
npm run anchor       # anchors the chain head on devnet -> real signature (needs a funded key)
npm run x402-serve   # OPTIONAL pay-per-verify server: first `npm i x402-solana @solana/web3.js @solana/spl-token`,
                     # then set X402_TREASURY_ADDRESS + X402_FACILITATOR_URL
```

## Default Stack (June 2026)

All versions verified 2026-06-30 (see [resources.md](skill/resources.md)).

| Layer | Choice | Notes |
|-------|--------|-------|
| Client SDK | `@solana/kit` 6.10.0 | Node ≥ 20.18.0; latest compatible with `@solana-program/memo` 0.11.2 |
| Anchor (demo) | `@solana-program/memo` 0.11.2 | program id from `MEMO_PROGRAM_ADDRESS`, not hardcoded |
| Hashing | SHA-256 over canonical JSON | Node `crypto`; deterministic |
| Calibration data | Jupiter Predict `api.jup.ag/prediction/v1` | `x-api-key`; **US/SK IP-blocked** |
| MCP | `@modelcontextprotocol/sdk` 1.29.0 | read-only verify/score tools |
| Testing | Vitest 4.x | pure spine + mandatory tamper test |

## Agents

| Agent | Model | Purpose |
|-------|-------|---------|
| **accountability-architect** | opus | System design: ledger + calibration + anchor strategy |
| **ledger-engineer** | sonnet | Implement verdict schema, canonical JSON, hash chain, anchor |
| **calibration-analyst** | sonnet | Scoring math, market benchmarking, interpreting scores |

## Commands

| Command | Description |
|---------|-------------|
| `/scaffold-ledger` | Drop the hash-chained decision ledger into a project |
| `/score-agent` | Score recorded convictions vs real outcomes (Brier, edge, Sharpe) |
| `/verify-chain` | Recompute the chain and detect tampering |
| `/anchor-root` | Anchor the chain head to devnet via Memo and print the signature |

## Usage Examples

### Tamper-evidence (offline, deterministic)

```bash
$ npm run verify-chain
1. Clean chain (4 entries): verify ok=true brokenAt=null
2. Tampered entry 1 conviction 0.6 -> 0.99 (without re-signing the chain)
3. Tampered chain: verify ok=false brokenAt=1 reason="content hash mismatch at entry 1 (entry was altered)"
```

### Calibration scoring (read-only, global, no trade)

```bash
$ npm run score
OUTCOMES: REAL Jupiter Predict resolutions
agent decisions: ILLUSTRATIVE & OUTCOME-BLIND (convictions from sha256(marketId), never the result)

REAL — agent probabilities vs real outcomes
  Brier (agent)        0.2571   (lower is better; 0 = perfect)
  Brier skill score    -0.0283  (vs 0.5 baseline; 1 = perfect, 0 = no skill)
  Hit rate             60.7%

Market-relative (needs decision-time price)
  Edge over market     n/a   (resolved-market endpoint exposes only post-settlement prices)
```

> **What is real vs illustrative.** The outcomes are **real**: 89 resolved Jupiter Predict markets,
> reduced from a live capture taken in a permitted (GB) region and sha256-anchored to the raw payloads
> (`fixtures/raw/`). The agent ledger is **illustrative and deliberately outcome-blind** — there is no
> deployed agent, so convictions are derived from `sha256(marketId)` and *never* from the result; a
> skill score near 0 is therefore the expected, honest outcome (it proves the scorer is grounded in real
> data, not rigged). **Edge over market / Sharpe are n/a** because a resolved market's price collapses to
> its settlement value (0/1) — using it would make "the market" a perfect oracle and fabricate the edge.
> Capture OPEN-market price snapshots to populate those. Re-derive everything with
> `npm run capture-market -- <out> --from <raw…>` then `build-illustrative-decisions.ts`.
>
> **Decision-time price artifact.** `fixtures/captured-prices.json` contains 248 real open-market price
> snapshots reduced from `fixtures/raw/jup-events-open.json`. They currently overlap with 0 of the 89
> resolved markets, so the benchmark remains `n/a`; once any captured `marketId` resolves, refresh
> `captured-resolutions.json` and rerun `build-illustrative-decisions.ts` to print real edge/Sharpe.

### On-chain anchor (real devnet signature)

```bash
$ npm run prepare-anchor-key
Fee payer address: 5njMPMKBJ6JWQT6guEuiEkPQfbnRTWj1YEqeozLLfCRU

$ SOLANA_KEYPAIR=~/.config/solana/devnet.json npm run anchor
Chain head to anchor: 460f4ae42c5a02c35de892d24dff35f6c93326618e5f8d406f0940e9f12458d5
Anchored on-chain.
  signature : 3kHeLeh9QgfX7APQdwfjQLixo59dUxw3koYaEHomptQfG6eUM3Ux2hPy4zX1bU5nn7oFcLTak9GRNgoDef7aqtLx
  explorer  : https://explorer.solana.com/tx/3kHeLeh9QgfX7APQdwfjQLixo59dUxw3koYaEHomptQfG6eUM3Ux2hPy4zX1bU5nn7oFcLTak9GRNgoDef7aqtLx?cluster=devnet
```

> **Real anchor signature:** produced on devnet with a funded fee-payer. The Memo commits chain head
> `460f4ae42c5a02c35de892d24dff35f6c93326618e5f8d406f0940e9f12458d5`; the explorer link above is the
> citable on-chain artifact.

## Repository Structure

```
.
├── CLAUDE.md                       # Claude configuration hub
├── README.md
├── LICENSE                         # MIT
├── install.sh / install-custom.sh
├── skill/
│   ├── SKILL.md                    # thin router
│   ├── verdict-and-chain.md
│   ├── calibration-scoring.md
│   ├── jupiter-predict-adapter.md
│   ├── onchain-anchor.md
│   ├── integrations.md
│   ├── security.md
│   └── resources.md
├── agents/                         # accountability-architect, ledger-engineer, calibration-analyst
├── commands/                       # /scaffold-ledger /score-agent /verify-chain /anchor-root
├── rules/                          # path-scoped TypeScript rules
├── src/                            # runnable reference implementation
├── examples/
│   ├── score-a-real-market/        # centerpiece: read-only calibration over real outcomes
│   ├── attest-reputation/          # ledger -> score -> registry-ready attestation
│   ├── anchor-root-memo.ts         # devnet Memo anchor script; prints a real signature when funded
│   └── verify-and-tamper/          # chain-break detection
├── test/                           # vitest
├── docs/                           # roadmap.md
└── README.md                       # install, examples, stack, and submission notes
```

## Development Workflow

### Two-Strike Rule

If the same build, test, or verification step fails **twice** on the same root cause, **STOP**: write the
exact error, the two attempts, and the options in working notes, and ask. Do not loop, do not silently
work around it, do not delete a failing test to make it pass.

### Verify everything

No external fact (endpoint, version, program id, account shape) enters the code unverified. Keep source
links and version notes current in [resources.md](skill/resources.md).

### Branch convention

`<type>/<scope>-<description>-<DD-MM-YYYY>`, e.g. `feat/agent-accountability-30-06-2026`.

## Related

- [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — core (extended here)
- [Solana AI Kit](https://github.com/solanabr/solana-ai-kit) — the kit this addon plugs into
- [Jupiter Predict](https://developers.jup.ag/docs/prediction) — calibration ground truth
- [SPL Memo](https://www.solana-program.com/docs/memo) — the demo anchor program

## Contributing

Issues and PRs welcome. Keep the non-negotiables: no hardcoding, no fabrication, no mocks presented as
real, spine before optionals, and the Two-Strike Rule.

## License

MIT — see [LICENSE](LICENSE).
