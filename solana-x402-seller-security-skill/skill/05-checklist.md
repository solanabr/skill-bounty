# Pre-prod GO / NO-GO checklist (x402 seller)

Copy into your PR. Each item maps to an invariant/attack and a checker rule. Run
`node skill/checker/x402-seller-lint.mjs <your-src>` first; then confirm the items
the linter cannot see (it is heuristic, not a proof).

## Blocking — must be GO before shipping

- [ ] **Settle every verified payment** — no `verify` without a matching `settle`.
      (I1 · Attack denial-of-settlement · `R4`)
- [ ] **Deliver only after settlement** — body is never returned before `settle`
      resolves successfully. (I1 · Attack I-A · `R5`)
- [ ] **Resource binding** — signed `resource_id` is asserted `=== request path`
      before grant. (I3 · cross-resource substitution · `R2`)
- [ ] **Pre-grant idempotency** — atomic claim of `(pay_id, resource_id)` before
      serving; replays rejected. (I4 · Attack II · `R3`)
- [ ] **Canonical replay key** — idempotency keyed on a canonical `pay_id`, not
      raw header bytes. (M1 · `R10`)
- [ ] **Caller-bound settlement** — own settlement contract enforces
      `msg.sender == endorsed facilitator`. (Attack I-B · `R6`)
- [ ] **Solana base58 never lowercased** — `payTo`/`asset`/`mint`/`feePayer`
      normalization is gated behind an SVM check. (funds-loss · `R1`)
- [ ] **Multi-rail parity** — every rail's atomic amount derived from one base
      (identical dollar value). (I2 · `R7`)

## Strongly recommended

- [ ] **No-store on paid responses** — `Cache-Control: no-store, private`; paid
      routes bypass shared caches. (Attack III · `R8`)
- [ ] **Freshness window** — payloads rejected outside `[now-W, now+W]` /
      `maxTimeoutSeconds`. (M1 · `R9`)
- [ ] **Confirmation depth** — `k≥3` for < $1, `k≥12` for > $10 (or blocking
      settle). (Attack I-A · P2 Corollary 10)
- [ ] **Server-side rail re-selection** — never settle against a buyer-echoed
      `payTo`/`asset`; rebuild the requirement from the payload's `network`.
- [ ] **Live 402 verified** — `curl -i` your endpoint: two rails, equal amounts,
      correct base58 case, `feePayer` present.

## Dynamic pricing only (costly compute / `up-to` allowances)

- [ ] Deferred delivery (buffer, release on settle) OR two-phase reserve→commit
      escrow. (I5 · Attack overdraft)
- [ ] Settlement-rate limiting enforced **failure-closed** at ingress (429 = deny
      service, never deliver free).

## Discovery (upstream of your code — review-only)

- [ ] Honest, verifiable registration metadata; no keyword stuffing.
- [ ] Aware that discovery ranking can be gamed (Attack IV); prefer registries
      with Sybil resistance and reputation weighting.

## Sign-off

- [ ] `x402-seller-lint` verdict = **GO** (no CRITICAL/HIGH).
- [ ] Items above the linter cannot check are manually confirmed.
- [ ] On-chain settlement verified on a real (test) payment.

> Reminder: a clean linter run is **necessary, not sufficient**. Pair it with
> review and an on-chain test settlement.
