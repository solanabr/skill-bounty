# Attacks → defenses (seller playbook)

Source: *Five Attacks on x402 Agentic Payment Protocol* — arXiv:2605.11781
(`[P2]`), cross-referenced with the invariants in `01-invariants.md` (`[P1]`).
P2 ran 25,000+ requests across 48 configs on local chains + Base Sepolia and
audited 3 SDKs + 4 live endpoints. Each attack below names its checker rule.
Content rephrased for compliance.

## Attack I-A — Revert-grant (optimistic execution) · `R5`

**What**: server grants on a non-final signal (mempool/shallow inclusion); a
reorg or replacement then removes the payment. The HTTP response cannot be clawed
back. P2 measured revert-grant probability up to ~5.18%.
**Defense (M4)**: deliver only after settlement, or after `k` confirmations.
P2's depth guidance for Base: `k≥3` for resources < $1, `k≥12` for > $10. At
sub-cent micro-prices the blocking settle (~1s) is enough; the danger is "fire
optimistically for latency."

## Attack I-B — Settlement preemption (caller-unbound) · `R6`

**What**: any observer of `X-PAYMENT` (a TLS-terminating proxy, gateway, logger,
or a Byzantine server) redeems the authorization first. The payer is charged, the
honest settlement reverts on the consumed nonce, the buyer gets no service.
**Defense (M2)**: bind settlement to the endorsed facilitator. Permit2: include a
`facilitator` field in the `Witness` and enforce `msg.sender == witness.facilitator`
in `settle()`. EIP-3009: route through a facilitator-bound wrapper. Private relays
are only secondary — they don't stop an observer who already has the header.

## Attack II — Replay / idempotency (DGR=n) · `R3`

**What**: the same `X-PAYMENT` is resent (retries, concurrency, re-encodings). If
the server doesn't atomically record the payment identity before granting, one
payment yields many grants. P2 observed **248 HTTP grants for 1 on-chain
settlement** on a live endpoint. SDK retries and load-balancer retries trigger
this even without a malicious client.
**Defense (M3)**: treat `X-PAYMENT` as single-use. Atomically claim the
`(pay_id, resource_id)` pair **before** granting, within a bounded TTL. Key on a
**canonical** pay_id, not raw header bytes (`R10`) — else whitespace/ordering
variants slip past.

## Attack II (variant) — Cross-resource substitution · `R2`

**What**: I3 violation. A payment for resource A unlocks resource B at the same
price because the signature isn't bound to the resource. Bypasses inventory
limits, KYC gates, or tiered access that happen to share a price.
**Defense (M3)**: before forwarding to the facilitator, assert the signed
`resource_id` equals the requested path. Resource binding and idempotency are
**distinct** checks — do both.

## Attack III — Header / proxy confusion & cache leakage · `R8`

**What**: x402 puts spendable material and paid artifacts into ordinary HTTP. A
CDN/proxy without `no-store` caches a paid response and serves it to unpaid
clients — P2 measured **100% leak** through `nginx proxy_cache`. Duplicate-header
merging can also make the origin verify a different payload than the client sent.
**Defense (M5)**: paid responses must carry `Cache-Control: no-store, private`;
bypass shared caches; don't normalize/merge/duplicate `X-PAYMENT`.

## Attack IV — Server-selection (discovery) · review-only

**What**: before payment even starts, an attacker games Bazaar-style discovery
(crafted metadata, Sybil listings) to get an agent to pick a malicious endpoint.
P2: a single crafted server won selection **71.8%** of the time; five Sybils,
**60.2%**. This is upstream of your seller code; the checker does not cover it.
**Defense (M6)**: discovery layers should validate metadata, weight by
reputation, resist Sybils, and diversify ranking. As a seller, register honest
metadata and a verifiable identity.

## Free-riding family (denial of settlement / overdraft) · `R4`

**What**: verify-without-settle, or rate-limited settlement after optimistic
delivery, or `up-to` allowance overdraft for dynamic pricing. All = service
delivered, payment not (fully) collected. P1 reached up to **100% leakage**.
**Defense**: always settle a verified payment (`R4`); for dynamic pricing use
two-phase reserve→commit (escrow) or deferred delivery (buffer, release on
settle); throttle failure-closed at ingress.

## Quick map

| Attack | Invariant | Mitigation | Checker rule |
|---|---|---|---|
| I-A revert-grant | I1 | M4 settle/k-conf before deliver | R5 |
| I-B preemption | payment↔service | M2 caller-bound settle | R6 |
| II replay | I4 | M3 claim pay_id before grant | R3, R10 |
| cross-resource | I3 | M3 resource binding | R2 |
| III cache leak | payment↔service | M5 no-store | R8 |
| denial of settlement | I1/I5 | settle / failure-closed | R4 |
| value/parity | I2 | derive amounts from one base | R7 |
| stale replay | replay | M1 freshness window | R9 |
| Solana base58 | I1 (funds) | never lowercase base58 | R1 |
