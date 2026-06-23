# solana-x402-seller-security-skill

The first **security-first** agent skill for x402 **sellers** on Solana. Most x402
material teaches you how to *accept* a payment; this skill teaches you how to
accept one **without getting drained** — grounded in the 2026 academic security
literature **and** a live, multi-rail (Base + Solana) production seller you can
audit right now.

It ships:
1. A **token-efficient skill** (`skill/SKILL.md` + 5 routed docs) mapping the five
   formal x402 **Security Invariants** and the documented attacks to concrete,
   Solana-aware seller defenses.
2. A **zero-dependency heuristic checker** (`skill/checker/`) that scans seller
   code and flags each weakness with a CRITICAL/HIGH/MEDIUM severity, the
   violated invariant, the fix, and the paper citation. Exit `0`=GO, `1`=NO-GO.

## The problem it solves

x402 couples synchronous HTTP authorization with asynchronous on-chain
settlement. That gap is a documented attack surface: the 2026 papers show
cross-resource substitution (100% success vs official SDKs), replay producing
**248 grants for one payment**, revert-grants, settlement preemption, and cache
leakage — and x402 security is being called *"DeFi's next big audit market."*
On **Solana**, a single reflexive `.toLowerCase()` on a base58 address means
**lost funds** — a failure mode the EVM-centric papers don't even mention.

No existing skill targets the **seller side** on Solana. Auditor skills target
Rust programs; payment guides target the happy path. This fills that gap.

## Why it's not AI slop (verify in ~30s)

```bash
curl -i https://hypernatt.com/api/m2m/similarity-match   # real 402, accepts[] = Base + Solana, equal amounts
curl    https://hypernatt.com/.well-known/x402            # networks: eip155:8453 + solana:5eykt4...
```

The defenses in this skill run in that live seller. The proof table at the top of
[`skill/SKILL.md`](skill/SKILL.md) is honest: it marks what is `LIVE`, what is
`PARTIAL`, and what the checker enforces — because a real seller doesn't satisfy
all five invariants for free, which is exactly why the checker exists.

## Install

```bash
# from this repo
bash install.sh                 # auto-detects ~/.claude/skills or .cursor/skills
bash install.sh /custom/path    # or pass a target skills directory
```

Or just point your agent / coding tool at `skill/SKILL.md` — it is the entry
point and routes to the focused docs on demand.

## Use the checker

```bash
node skill/checker/x402-seller-lint.mjs path/to/seller/      # scan file or dir
node skill/checker/x402-seller-lint.mjs --json src/          # machine-readable
cat handler.ts | node skill/checker/x402-seller-lint.mjs -   # stdin
node --test skill/checker/x402-seller-lint.test.mjs          # run the skill's tests
```

Requires Node ≥ 18. No npm install, no network, no secrets — pure static analysis.

## Layout

```
skill/
  SKILL.md                 entry point: proof table + routing
  01-invariants.md         the 5 Security Invariants (the framework)
  02-attacks-defenses.md   each attack -> concrete defense -> checker rule
  03-solana-money-safety.md base58, SPL mint, feePayer, multi-rail parity
  04-verify-settle-flow.md  canonical verify -> settle -> deliver ordering
  05-checklist.md          copy-paste pre-prod GO/NO-GO checklist
  checker/
    rules.mjs              10 rules, each mapped to an invariant/attack/paper
    x402-seller-lint.mjs   CLI (file/dir/stdin, text or --json)
    x402-seller-lint.test.mjs  unit + seeded property tests (node --test)
    fixtures/              one hardened "safe" sample + one per rule
```

## Honesty

The checker is a **heuristic linter, not a proof**: a clean report is necessary,
not sufficient. Pair it with code review and an on-chain test settlement.

## Sources

- Ling et al., *Demystifying Logic Flaws in x402-Enabled Payment Systems*,
  arXiv:2605.30998 — the five Security Invariants.
- Li, Wang, Wang, *Five Attacks on x402 Agentic Payment Protocol*,
  arXiv:2605.11781 — attacks + mitigations M1–M6.

Content was rephrased from these sources for licensing compliance; section
numbers are cited so claims can be verified against the originals.

## License

MIT © 2026 Hamet Diallo (DIALLOUBE-RESEARCH). See [LICENSE](LICENSE).
