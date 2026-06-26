# Submission — solana-tx-doctor

**Canonical repo:** https://github.com/waquar213/solana-tx-doctor (MIT)

**One-liner:** An AI skill that diagnoses and fixes failed, reverted, or dropped Solana transactions through a disciplined *decode → explain → fix → verify* loop.

## The problem

Every Solana builder repeatedly loses time to:
- cryptic `custom program error: 0x...` failures and `AnchorError` codes,
- account-constraint violations (`ConstraintSeeds`, `AccountNotInitialized`, …),
- `exceeded CUs` compute-budget overruns,
- and transactions that silently **never land** (dropped, expired, fee-raced).

The cause is always in the logs, the error code, and the simulation — but reading it correctly requires knowing hex→decimal conversion, the Anchor/SPL/System code maps, Token-2022 extension gotchas, and 2026 landing mechanics. **No existing kit skill packages the *failure* side of Solana.**

## What it does

A progressive-disclosure `skill/SKILL.md` hub routes to focused, token-efficient references:

| File | Covers |
|------|--------|
| `diagnose.md` | Master decision tree — classify any failure from its logs/error |
| `error-codes.md` | Decode Anchor (100–4100), custom (6000+), SPL Token & System codes |
| `landing.md` | Dropped/expired txs: priority fees, CU limits, retries, Jito, durable nonces |
| `compute-budget.md` | `exceeded CUs` — measure and tune compute |
| `token-errors.md` | SPL Token & Token-2022 (ATAs, frozen, transfer hooks, decimals) |
| `simulation.md` | Simulate before/after sending; read the result correctly |
| `tooling.md` | RPC, `solana confirm`, explorers, Helius, the decoder |

Plus a `tx-doctor` **agent**, `/diagnose-tx` + `/fix-landing` **commands**, enforced **rules** (`rules/diagnostics.md`), and a zero-dependency **read-only** decoder (`scripts/decode-tx.mjs`).

## Tested (not a mock)

The decoder was run against a **real failed mainnet transaction** and correctly diagnosed a Jupiter swap that reverted on slippage:

```
Instruction #5 failed with Custom error 6010 (0x177a).
→ Custom user error (variant index 10).
Program log: AnchorError ... Error Code: MinReturnNotReached. Min return not reached.
```

## Fit

Matches the kit's reference shape (`solana-game-skill`): `SKILL.md` hub, `agents/`, `commands/`, `rules/`, installer, progressive loading. Current to the 2026 stack (`@solana/kit` + web3.js v1, Anchor 0.31+, Token-2022, versioned txs). MIT licensed — ready to merge or submodule.

## Judging fit

- **Usefulness** — a daily, universal pain; the tool builders reach for the moment a tx misbehaves.
- **Novelty** — the only skill focused on *decoding* failed transactions + a working tested decoder.
- **Quality** — accurate code tables, verified against a real on-chain failure, safe by default (read-only, never asks for keys).
- **Fit** — drops straight into the kit's structure.
