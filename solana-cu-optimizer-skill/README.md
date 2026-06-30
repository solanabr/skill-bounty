# Solana CU Optimizer Skill for Claude Code

A Claude Code / Codex skill that turns a coding agent into a **compute-unit (CU) performance
engineer** for Solana programs: measure CU per instruction, attribute the cost, apply
*measured* optimizations, gate regressions in CI, and—when a path is proven hot—guide an
Anchor→Pinocchio rewrite.

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill)

## The problem it solves

Hitting the compute-unit ceiling is one of the most common, least-tooled walls in Solana
development. Today, optimization means manually eyeballing `consumed N of M compute units`
logs and guessing. 

> **See it in action:** 
> ```console
> 🤖 User: "Optimize my derive_pda instruction"
> 🧠 Agent: [Running Mollusk...] Baseline is 12,136 CU. 
> 🧠 Agent: [Applying cached bump pattern...] 
> 🧠 Agent: [Re-benching...] New CU is 1,651. 
> ✅ Result: 86.3% CU reduction proven and gated in CI!
> ```

Programs blow the 200,000 CU default, overpay priority fees by requesting
a blind 1,400,000, and silently regress CU when a later PR adds a `find_program_address` in a
loop — with nothing to catch it.

The core Solana dev skill **explicitly excludes** runtime/CU profiling. This skill fills that
gap with a **measure-first** discipline and a **real, runnable harness** — not prose.

## What it does

- **Measures** CU per instruction with the real [Mollusk](https://github.com/anza-xyz/mollusk)
  bencher (`mollusk-svm-bencher` 0.13.4).
- **Attributes** cost to causes (PDA derivation, deserialization, logging, heap, CPI).
- **Optimizes** with a library of *cited, measured* patterns — e.g. caching a PDA bump
  (`find_program_address` ≈12,136 CU → `create_program_address` ≈1,651 CU).
- **Gates** CU regressions in CI with a zero-dependency diff tool (unit-tested).
- **Ports** proven-hot paths to Pinocchio (the `p-token` rewrite measured `transfer`
  4,645 → 76 CU) — safely, re-implementing every check by hand.

Every CU number is either **measured on your toolchain** or **cited to a primary source**
([skill/resources.md](skill/resources.md)). The skill never reports a number it did not
measure.

## What's included

### Skill files (progressive disclosure)

| Skill | Description |
|-------|-------------|
| [skill/SKILL.md](skill/SKILL.md) | Entry point + routing |
| [measure.md](skill/measure.md) | Mollusk bencher, `cargo build-sbf`, CU logs |
| [budget-model.md](skill/budget-model.md) | CU limits, block ceiling, limit↔fee link |
| [patterns.md](skill/patterns.md) | Measured optimization patterns, ranked |
| [anchor-tuning.md](skill/anchor-tuning.md) | Anchor-specific wins |
| [pinocchio-port.md](skill/pinocchio-port.md) | When/how to port to Pinocchio |
| [regression-gate.md](skill/regression-gate.md) | CI gate, thresholds, baselines |
| [interpreting.md](skill/interpreting.md) | Attribute CU to causes |
| [sync-client.md](skill/sync-client.md) | **Cross-domain:** Sync limits to frontend TS |
| [rpc-debugging.md](skill/rpc-debugging.md) | Fetch and debug live TX logs via RPC |
| [limits.md](skill/limits.md) | What CU measurement can't tell you |
| [resources.md](skill/resources.md) | Pinned sources for every figure |

### Runnable tools (no mocks)

| Tool | Description |
|------|-------------|
| [tools/examples/pda-bench](tools/examples/pda-bench) | Native program: slow vs cached-bump derivation |
| [tools/bencher](tools/bencher) | Mollusk CU bencher → `compute_units.md` |
| [tools/cu-diff](tools/cu-diff) | Zero-dep regression gate + 9 unit tests |
| [tools/fetch-tx-logs](tools/fetch-tx-logs) | Zero-dep RPC fetcher for live debugging |
| [tools/evals](tools/evals) | Reproducible eval: asserts the win + the gate |

### Agents & commands

| Agent | Model | Purpose |
|-------|-------|---------|
| [cu-profiler](agents/cu-profiler.md) | opus | Profiling, attribution, planning |
| [pinocchio-porter](agents/pinocchio-porter.md) | sonnet | Guided Anchor→Pinocchio port |

| Command | Purpose |
|---------|---------|
| [/profile-cu](commands/profile-cu.md) | Build + benchmark; write/refresh baseline |
| [/cu-diff](commands/cu-diff.md) | Compare vs baseline; fail on regression |
| [/optimize-cu](commands/optimize-cu.md) | Apply ranked optimizations, re-measure |
| [/sync-frontend-cu](commands/sync-frontend-cu.md) | **Cross-domain:** apply limits to TS clients |
| [/debug-tx-cu](commands/debug-tx-cu.md) | Fetch & debug live TX logs via RPC |
| [/port-pinocchio](commands/port-pinocchio.md) | Guided Pinocchio port of a hot path |

## Installation

### Standard (defaults)

```bash
git clone https://github.com/<your-fork>/solana-cu-optimizer-skill
cd solana-cu-optimizer-skill
./install.sh        # interactive with defaults
./install.sh -y     # non-interactive
```

Installs `solana-dev` + `solana-cu-optimizer` to `~/.claude/skills/` and copies `CLAUDE.md`
to `~/.claude/`.

### Custom (choose location / skip core skill)

```bash
./install-custom.sh
```

## Try the harness (requires the Solana/Agave toolchain + Node ≥18)

```bash
make test     # zero-dep unit tests for the regression gate (no toolchain needed)
make bench    # build the example program + measure CU with Mollusk
make eval     # full reproducible eval: prove the win is real and the gate fires
make diff     # gate current CU vs the committed baseline
```

> The Node unit tests run with no Solana toolchain. `make bench`/`eval` require Agave
> (`cargo build-sbf`) — install via `sh -c "$(curl -sSfL https://release.anza.xyz/v4.1.0/install)"`.

## Testing the AI Commands (Cross-Domain & Debugging)

You can test the new cross-domain and debugging features directly without a Rust toolchain:

**1. Live Transaction Debugging**
Run the zero-dependency fetcher against any mainnet transaction to extract its CU logs:
```bash
# Example (replace with a real tx signature)
node tools/fetch-tx-logs/fetch-cu.mjs 4PMyFwR5K5wW11D4T5jK8wK3K4K9K8jK8wK3K4K9K8jK8wK3K4K9K8jK
```
*Or via AI:* Prompt your agent with `"Run /debug-tx-cu on transaction <your-tx-sig>"`

**2. Frontend TypeScript Sync**
To test the AI's ability to sync backend limits to the frontend:
1. Create a dummy `client.ts` file in your workspace with an Anchor RPC call (e.g. `program.methods.myInstruction().rpc()`).
2. Prompt your agent: `"I measured myInstruction at 12,500 CU. Run /sync-frontend-cu to update my client code."`
3. Watch the AI calculate the 10% safety buffer and inject `ComputeBudgetProgram.setComputeUnitLimit({ units: 13750 })` into your TypeScript file.

## Default stack (June 2026)

| Layer | Choice |
|-------|--------|
| Bench harness | mollusk-svm / mollusk-svm-bencher 0.13.4 |
| Anchor | anchor-lang / anchor-cli 1.1.2 |
| SDK | solana-program 4.0.0, solana-sdk 4.0.1, Rust 2021 |
| Runtime | Agave v4.1.0 |
| Hot-path target | pinocchio 0.11.2 |

All versions are pinned and dated; sources in [skill/resources.md](skill/resources.md).
Re-verify on a calendar cadence — especially the live block CU limit (SIMD-0286 → 100M is
proposed, not live).

## Repository structure

```
solana-cu-optimizer-skill/
├── CLAUDE.md · README.md · LICENSE · Makefile · EVAL_REPORT.md
├── install.sh · install-custom.sh
├── skill/        # SKILL.md + 9 focused, progressively-loaded files
├── agents/       # cu-profiler (opus), pinocchio-porter (sonnet)
├── commands/     # /profile-cu /cu-diff /optimize-cu /port-pinocchio
├── rules/        # rust.md (CU-aware), ci.md (gate hygiene)
├── tools/        # pda-bench program · Mollusk bencher · cu-diff · evals
└── .github/workflows/  # bench.yml · eval.yml
```

## How it stays honest

- No CU number is hard-coded as "measured" — the eval asserts **relative** properties
  (slow ≫ fast, gate fires) against freshly benchmarked numbers, and cites absolute figures
  to primary sources.
- The regression gate's correctness is proven by `tools/evals/verify.mjs` and 9 unit tests.
- Safety is never traded for CU — every optimization preserves owner/signer/PDA/arithmetic
  checks; risky changes route through solana-dev → `security.md`.

## Two-Strike Rule

If an optimization fails to move CU as predicted twice on the same path, the skill STOPS,
presents the measurements, and asks — rather than guessing a third change.

## Related

- [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — core dependency
- [Mollusk](https://github.com/anza-xyz/mollusk) — the benchmark harness
- [Surfpool](https://github.com/txtx/surfpool) — mainnet-fork testing (confirm CU under real accounts)

## Contributing

1. Fork the repo
2. `git checkout -b feat/my-feature-29-06-2026`
3. `make test && make eval` (green before PR)
4. Open a PR

## License

MIT — see [LICENSE](LICENSE).

---

Built for the Solana AI Kit · Powered by [Superteam Brasil](https://github.com/solanabr)
