# anchor-payfi-debugger-skill

**Category**: Cross-domain — Anchor Dev Tooling × PayFi  
**Author**: nayrbryanGaming  
**Repo**: https://github.com/nayrbryanGaming/anchor-debugger-skill  
**Live Demo**: https://anchor-debugger-skill.vercel.app  
**License**: MIT

---

## What this skill does

A production-grade Claude Code skill for Solana developers building PayFi and Anchor programs. It solves two layers of daily developer pain in one skill:

**Layer 1 — Anchor core debugging** (universal for every Solana builder):
- Diagnose failing transactions from logs/signature alone
- Decode cryptic error codes: `0x1775`, `ConstraintSeeds`, `AccountDiscriminatorMismatch`
- 300+ errors across Anchor, System Program, and Token Program — with causes + exact fixes
- CU profiling, zero-copy patterns, accurate budget setting
- Program upgrade safety: struct migration, IDL diff, breaking change detection
- Pre-flight simulation patterns, PDA pitfalls, account reload after CPI

**Layer 2 — PayFi-specific** (unique in the ecosystem):
- Diagnose escrow unlock failures caused by **clock drift** (on-chain time ≠ wall clock)
- Debug streaming payment stops caused by **rent drain**
- Diagnose x402 agent payment rejections (quote expiry, mint mismatch, replay)
- Stablecoin decimal mismatch debugging (USDC 6 decimals vs SOL 9)
- Priority fee strategy for **batch payment settlement** under high TPS
- Production Anchor patterns: time-locked escrow, per-slot streaming, x402 payments, yield-bearing escrow
- Live monitoring patterns for stale escrows and low streams

## Skill structure

```
anchor-payfi-debugger-skill/
├── skill/
│   ├── SKILL.md                   ← smart token-efficient router
│   ├── tx-debugging.md
│   ├── compute-optimization.md
│   ├── error-catalog.md           ← 300+ errors
│   ├── upgrade-safety.md
│   ├── simulation.md
│   ├── common-pitfalls.md
│   ├── payfi-overview.md
│   ├── payfi-tx-debugging.md
│   ├── payfi-patterns.md          ← escrow/streaming/x402 Anchor code
│   ├── payfi-cu-pitfalls.md       ← clock drift · rent · priority fees
│   └── payfi-simulation.md
├── agents/anchor-debugger.md
├── commands/
│   ├── debug-tx.md
│   ├── optimize-cu.md
│   └── check-upgrade.md
├── rules/anchor-rules.md
├── install.sh
└── README.md
```

## Install

```bash
curl -sSL https://raw.githubusercontent.com/nayrbryanGaming/anchor-debugger-skill/master/install.sh | bash
```

## Why it stands out

- **Cross-domain**: the only skill covering Anchor debugging + PayFi in one progressive router
- **Real problems**: clock drift, rent safety, x402 quote expiry — problems that silently destroy payment programs and no existing skill documents
- **Production code**: complete Anchor patterns with error handling, checked arithmetic, rent validation — not pseudocode
- **Token-efficient**: SKILL.md routes to only the relevant sub-skill; a stream question never loads the upgrade safety file
- **2026 stack**: Anchor 0.31.x, Agave 2.x, Web3.js v2, Pyth pull oracle, x402 protocol, Token-2022
