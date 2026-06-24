# Wallet Risk Triage

Use this file for public-source wallet-risk reviews before paying, accepting high-value payments, or escalating suspicious activity.

This workflow is operational triage only. It is not a legal opinion, sanctions determination, or compliance approval.

## Inputs

- Address.
- Chain and cluster.
- Intended action.
- Counterparty context, if known.
- Time sensitivity.

Do not ask for private keys, seed phrases, KYC documents, or non-public customer data.

## Evidence Ladder

Use the strongest available public evidence:

1. Exact address and chain validation.
2. Official explorer or RPC account/transaction data.
3. Mint and token-account ownership checks when reviewing token payments.
4. OFAC exact digital-currency address search or downloaded list match.
5. Public scam-report sources such as Chainabuse, with report quality noted.
6. Public labels from reputable explorers or analytics tools, with limitations.
7. Transaction pattern review: recent creation, dust spam, mixer/exchange exposure, high-risk counterparties, sudden balance movement.

## Confidence Labels

- `High concern`: exact sanctions/list match, issuer blacklist, confirmed exploit/scam label from strong public source, or direct interaction with known illicit infrastructure.
- `Medium concern`: repeated public reports, suspicious flow pattern, recent high-risk counterparties, or inconsistent identity claims.
- `Low concern`: no direct public risk signal found, but limited history or incomplete evidence.
- `Inconclusive`: source unavailable, chain unsupported, address ambiguous, or evidence conflicts.

Never say "safe". Say "no obvious public risk signal found from checked sources" when appropriate.

## OFAC Handling

OFAC states that digital currency addresses may appear on sanctions lists and that the Sanctions List Search can query digital currency addresses by exact ID field match. If any sanctions-related signal appears:

- Stop before recommending a transaction.
- Preserve source, timestamp, and exact match text.
- Recommend qualified sanctions counsel or compliance review.
- Do not advise on evasion, workarounds, splitting transfers, or alternate routing.

## Output Template

```text
Verdict: Low concern / Medium concern / High concern / Inconclusive
Confidence: High / Medium / Low
Address checked:
Chain/cluster:
Checked at:

Evidence:
| Source | Result | Limitation |
|---|---|---|

Escalation flags:
- ...

Practical next step:
- ...
```

## Anti-Patterns

- Treating dust-token spam as proof of misconduct.
- Treating an exchange deposit address as proof of the user's identity.
- Treating a missing sanctions match as a complete compliance approval.
- Ignoring chain specificity.
- Mixing legal advice with operational triage.

