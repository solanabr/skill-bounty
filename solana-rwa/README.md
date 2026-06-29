# Solana RWA Skill for Claude Code

A Claude Code / Codex skill for **tokenizing real-world assets on Solana and distributing value to holders** — compliantly, reproducibly, and provably. Built to slot into the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit).

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill). Owns the RWA-specific design; delegates generic program scaffolding to the core skill.

## The problem it solves

Every team building an RWA on Solana re-implements the same five things from scratch, with no skill in the ecosystem covering them:

1. **Compliant token setup** — which Token-2022 extensions (transfer hook, permanent delegate, default-frozen, confidential, interest-bearing) for which asset, and the init order that actually works.
2. **Compliance gating** — KYC allowlists, approve-to-hold onboarding, clawback, sanctions/jurisdiction screening — without leaking PII on-chain.
3. **Holder snapshots** — a slot-pinned, reproducible `owner → balance` map (legacy *and* Token-2022), minus issuer/treasury/pools.
4. **Distributions** — dividends/coupons/yield via pro-rata push, or large/optional payouts via a Merkle claim distributor — batched, idempotent, reconciled.
5. **Audit trail** — on-chain memo receipts, manifests, and reconciliation a transfer agent/auditor can actually use.

It's deliberately **cross-domain**: token engineering + compliance/legal + distribution mechanics + treasury. The primitives (Token-2022 extensions, `getProgramAccounts`, Merkle distributors, SPL Memo, Squads) are stable — which is exactly why this can be production-grade rather than a demo.

## What's inside

```
solana-rwa-skill/
├── skill/
│   ├── SKILL.md              # entry point + router (progressive disclosure)
│   ├── token-2022-rwa.md     # extension decision matrix + correct mint init order
│   ├── compliance-gating.md  # allowlist hook, default-frozen onboarding, clawback, screening
│   ├── holder-snapshot.md    # slot-pinned snapshots, exclusions, pro-rata math
│   ├── distributions.md      # push vs claim, batching, idempotency, partial-failure recovery
│   ├── merkle-distributor.md # tree build, proofs, reclaim, Jito/Streamflow/TokenTable lineage
│   ├── treasury-pda.md       # PDA treasury, authority separation, Squads multisig
│   ├── receipts-audit.md     # memos, manifests, reconciliation, investor reporting
│   ├── legal-compliance.md   # Reg D/S ↔ code mapping (explicitly NOT legal advice)
│   └── resources.md
├── agents/        rwa-architect (opus) · distribution-engineer (sonnet) · compliance-advisor (sonnet)
├── commands/      /snapshot-holders · /plan-distribution · /verify-distribution
├── rules/         rust.md · typescript.md   (auto-loading, glob-scoped)
├── scripts/       snapshot-holders.ts · build-merkle.ts   (runnable reference utils)
├── kit-integration/  registry-entry.json + how to slot into solana-ai-kit
├── CLAUDE.md · install.sh · install-custom.sh · LICENSE (MIT)
```

## Install

### Standard (defaults)
```bash
git clone https://github.com/Techkeyy/solana-rwa
cd solana-rwa-skill
./install.sh          # interactive, or:  ./install.sh -y
```
Installs `solana-rwa` (and the `solana-dev` core) to `~/.claude/skills/` and copies `CLAUDE.md`.

### Custom (location, skip core, CLAUDE.md placement)
```bash
./install-custom.sh
```

### Into the Solana AI Kit (as a submodule)
```bash
git submodule add https://github.com/Techkeyy/solana-rwa .claude/skills/ext/solana-rwa
```
Then add the entry from [`kit-integration/registry-entry.json`](kit-integration/registry-entry.json) to the kit's `skill-registry.json`. See [`kit-integration/README.md`](kit-integration/README.md).

## Reference scripts
```bash
cd scripts && npm install
npx tsx snapshot-holders.ts --mint <MINT> --rpc <URL> --program auto --out artifacts/
npx tsx build-merkle.ts --snapshot artifacts/snapshot-XXXX.json --pool 1000000000 --out artifacts/
```
Output lands in the git-ignored `artifacts/` — holder data is cap-table-sensitive.

## Usage examples
```
"Which Token-2022 extensions for a tokenized T-bill that needs KYC, clawback, and NAV display?"
"Set up an approve-to-hold flow: accounts frozen until KYC, then thawed."
"Snapshot holders of <mint> at the latest finalized slot, excluding our treasury and the Orca pool."
"Plan a USDC coupon distribution to those holders — push or claim?"
"Build a Merkle claim distributor for this allocation and tell me what to verify before publishing the root."
"Reconcile this distribution manifest against on-chain state."
```

## Safety posture
- **Not legal advice** — engineering controls only; lawfulness/exemption/accreditation → counsel + transfer agent.
- **No PII on-chain**; **no holder data in git** (pre-configured `.gitignore`).
- **Multisig** every value-moving authority; **dry-run on a fork** before mainnet; **two-strike rule** on failing runs.
- No shady executables, no telemetry, no opaque steps — the scripts are short and readable.

## Default stack (2026)
| Layer | Choice |
|---|---|
| Token standard | Token-2022 (Token Extensions) |
| Compliance | Transfer Hook + Default-Frozen + Permanent Delegate + Metadata |
| Snapshots | `getProgramAccounts` / DAS, finalized-slot-pinned |
| Distribution | Pro-rata push (USDC) · Merkle claim (Jito lineage) |
| Treasury | PDA-owned ATA + Squads multisig |
| Programs | Anchor (default) / Pinocchio — via solana-dev |
| Testing | LiteSVM · Mollusk · Surfpool fork |

## Related
- [solana-ai-kit](https://github.com/solanabr/solana-ai-kit) — the kit this slots into
- [solana-game-skill](https://github.com/solanabr/solana-game-skill) — structural reference
- [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — core dependency

## License
MIT — see [LICENSE](LICENSE).
