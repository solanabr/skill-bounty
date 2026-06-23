# The 5 x402 Security Invariants

Source: *Free-Riding in the AI Economy: Demystifying Logic Flaws in x402-Enabled
Payment Systems* — arXiv:2605.30998 (`[P1]`). The paper models an x402 system as
`<Shopper, Merchant, Facilitator, Blockchain>` and proves that a secure
implementation must uphold **five invariants** before transitioning a request to
`DELIVERED`. Violate any one and the economic trust model breaks. Content
rephrased for licensing compliance; see the paper for the formal statements.

## Why x402 is hard

x402 bridges two state machines with opposite guarantees:

- **HTTP**: synchronous, millisecond, succeed-or-fail-now.
- **Blockchain**: asynchronous, probabilistic finality, reorg-able.

A third-party **facilitator** glues them. That gap — verification now, settlement
later — is the root of every attack. Treat x402 as a **cross-layer protocol**, not
an HTTP wrapper.

## I1 — Payment Integrity

Delivery of a resource must imply a confirmed on-chain transaction bound to the
intended merchant. *Verification confirms the buyer CAN pay; only settlement MOVES
funds.* Breaks via two patterns:
- **Optimistic execution** — deliver after `verify` but before settlement finality
  (TOCTOU); a reorg/replacement later removes the payment.
- **Denial of settlement** — verify accepts a burst, but a settlement rate-limit
  (e.g. 429) drops the actual transfers after delivery → free service.

## I2 — Value Consistency

The value actually transferred must satisfy the resource's price: `v_tx ≥ P(r)`.
In a **multi-rail** 402 (Base + Solana), this extends to **cross-rail parity** —
every advertised rail must charge the same dollar amount, or a buyer picks the
cheap one.

## I3 — Context Binding

The signed authorization must be cryptographically bound to the **specific
resource id**, not just the merchant address. x402 signatures commit to
`<merchant, value, nonce, expiry>` and are *resource-agnostic*, so a proof for
resource A can be replayed against resource B at the same price ("pay A, get B").
P1 measured a **100% substitution success rate** against official SDKs. None of
the four official SDKs (TS, Python, Java, Go) bind the resource correctly.

## I4 — Authorization Uniqueness

A signed payload (its nonce) may settle **exactly one** request, even under N
concurrent requests. The blockchain rejects a duplicate nonce, so only one
*settlement* lands — but the merchant may still issue N *grants* (probabilistic
service duplication). On-chain nonce discipline ≠ off-chain exactly-once service.

## I5 — Execution Conservation

For costly server work (GPU inference, heavy compute), work must not begin unless
payment is secured (confirmed or locked). In dynamic "up-to allowance" pricing the
exact cost is unknown until execution finishes, so "settle-first" is impossible —
P1 demonstrates **allowance overdraft** and **denial of sustainability** attacks
reaching up to **100% leakage** (resources delivered, payment reverted).

## Mapping to defenses (P1 §6)

| Invariant | Root cause | Mitigation |
|---|---|---|
| I3 | resource-agnostic signature | **request-bound signatures**: sign `H(method‖URI‖body)` too |
| I4 | verify/settle atomicity gap | **stateful nonce linearization**: atomic SETNX lock (pending→used) |
| I1/I5 | deliver before settle | **pessimistic delivery**: settle/reserve before release; buffer + release-on-settle |
| I1 | rate-limit asymmetry | **failure-closed**: throttle at ingress, 429 instead of free service |

> The mathematical takeaway (P1 §7): the agentic web cannot adopt optimistic web
> patterns. It needs state-aware middleware that explicitly manages the
> verify→settle synchronization gap. The checker in this skill flags the most
> common places that gap leaks.
