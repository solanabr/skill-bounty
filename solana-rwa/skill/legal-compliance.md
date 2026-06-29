# Legal & Compliance Surface (Engineering View)

> **This is not legal, tax, or investment advice.** RWA issuance is regulated securities activity. This file maps *common regulatory requirements* to the *on-chain controls that typically enforce them*, so engineers build the right mechanisms and ask counsel the right questions. The determination of what is lawful for a specific offering, in specific jurisdictions, belongs to qualified counsel and your transfer agent — not this skill. Treat everything below as "controls to discuss with counsel," never as a compliance opinion.

The value of this file is the **requirement → control** translation. Lawyers specify restrictions in legal language; engineers must implement them precisely. Mistranslation is where compliant offerings break.

---

## Requirement → on-chain control map

| Regulatory requirement (verify with counsel) | On-chain control | Skill file |
|---|---|---|
| Only verified/eligible investors may hold | Transfer Hook allowlist + Default-Frozen | [compliance-gating.md](compliance-gating.md) |
| Investor must be accredited / qualified | Off-chain accreditation → allowlist add | [compliance-gating.md](compliance-gating.md) |
| Holding-period / lock-up (e.g. Reg D, Reg S) | Time-gated allowlist (`expires_at` / not-before), or non-transferable window | [compliance-gating.md](compliance-gating.md) |
| Jurisdiction / sanctions exclusion | Off-chain screening → allowlist gate, `expires_at` re-screen cadence | [compliance-gating.md](compliance-gating.md) |
| Issuer can reverse erroneous/illicit transfers | Permanent Delegate (clawback) | [token-2022-rwa.md](token-2022-rwa.md) |
| Cap on number of holders | Allowlist size enforcement (off-chain + on-chain count) | [compliance-gating.md](compliance-gating.md) |
| Auditable distributions / recordkeeping | Memo receipts + manifests + snapshot hashes | [receipts-audit.md](receipts-audit.md) |
| Regulator visibility into "private" balances | Confidential Transfer **with auditor key** | [token-2022-rwa.md](token-2022-rwa.md) |
| Disclosure documents bound to the asset | Metadata pointer → immutable disclosure URI | [token-2022-rwa.md](token-2022-rwa.md) |
| Force-redeem at maturity / call | Permanent Delegate + reclaim flow | [merkle-distributor.md](merkle-distributor.md) |

---

## Common structures (US-centric examples — confirm applicability with counsel)

These are *illustrative* of how exemptions translate to controls. Your structure, jurisdiction, and facts decide what actually applies.

- **Reg D 506(c)** (US private placement, accredited, general solicitation allowed): accreditation **must be verified** → only verified wallets get an allow-PDA; resale restrictions → time-gated allowlist / restricted secondary.
- **Reg S** (offers/sales outside the US): jurisdiction gating in the screening pipeline; distribution-compliance period as a not-before window on transfer.
- **Reg A+ / public-ish**: broader holder base, ongoing reporting → emphasis shifts to robust receipts/reporting and possibly a larger allowlist with lighter per-wallet gating (per counsel).
- **Tokenized fund / money-market (e.g. T-bill products)**: interest-bearing extension for NAV display, permanent delegate for redemptions, allowlist for eligible holders, frequent yield distributions (push model).

Stablecoins and some payment tokens follow *different* regimes (money-transmission / e-money / specific stablecoin laws) — don't assume securities controls map onto them.

---

## On/off-chain split (the privacy line)

| On-chain (public, minimal) | Off-chain (transfer agent / registrar) |
|---|---|
| "Wallet is permitted: yes/no" (allow-PDA) | Identity, KYC documents, accreditation evidence |
| Frozen/thawed state | Jurisdiction, sanctions-screen results + provenance |
| Balances (or confidential + auditor key) | Cap table, beneficial ownership, tax data |
| Distribution memos (campaign + hash refs) | Investor reports, statements, reason narratives |
| Disclosure-doc URI | The legal agreements themselves |

The chain enforces and proves; the registrar knows and explains. Never collapse the two by putting PII on-chain.

---

## Engineering checklist before an RWA goes live

- [ ] Counsel has reviewed the offering structure and the **specific** on-chain controls (not just "we use Token-2022").
- [ ] Allowlist write authority and freeze/permanent-delegate authorities are a **multisig**, with a documented change process. ([treasury-pda.md](treasury-pda.md))
- [ ] Permanent delegate / clawback capability is **disclosed** to investors.
- [ ] Re-screening cadence is enforced (`expires_at`), not just promised.
- [ ] Disclosure docs are at an **immutable** URI referenced by mint metadata.
- [ ] Distribution runs produce reconciled manifests + on-chain memos retained by the registrar.
- [ ] A documented procedure exists for clawback, freeze, redemption, and reclaim — with who approves each.
- [ ] Holder/manifest data is access-controlled and out of any public repo.

---

## What this skill will and won't do

**Will**: design and implement the on-chain controls; map a counsel-specified restriction to the right extension/program; build snapshots, distributions, receipts; flag where a design likely needs legal sign-off.

**Won't**: opine on whether an offering is legal, which exemption applies, whether someone is accredited, or whether a token is a security in a jurisdiction. When the user pushes for that, say plainly: that's a question for qualified counsel and the transfer agent, and route back to the engineering controls.

## Resources
- SEC Reg D: https://www.sec.gov/resources-small-businesses/exempt-offerings/regulation-d-rules-504-506
- SEC Reg S overview: https://www.sec.gov/about/divisions-offices/division-corporation-finance/regulation-s
- Token Extensions legal implications (BCAS): https://blog.bcas.io/solana-token-extensions-and-its-legal-implications
- For statutory legal-AI depth, see the kit's seed `crypto-legal-skill` (this file is the engineering-controls bridge, not a replacement).
