# The correct verify → settle → deliver order

Most seller bugs are **ordering** bugs. This is the canonical hardened flow,
derived from P1 §6 (Pessimistic Resource Delivery) and P2 M1–M5. It satisfies
I1, I3, I4 and closes Attacks I-A, I-B, II, III for static (fixed-price)
resources. (For dynamic/`up-to` pricing, see "Dynamic pricing" below.)

## Canonical order (static resource)

```
1. parse        X-PAYMENT  ->  payment payload (canonical decode)
2. BIND (I3)    assert signed resource_id === requested path     else 402   # R2
3. FRESH (M1)   assert payload within [now-W, now+W] / not expired else 402 # R9
4. CLAIM (I4)   atomically claim (pay_id, resource_id), TTL       else 409   # R3
                # SETNX-style: first claimer wins; replays rejected here
5. VERIFY (I1)  facilitator.verify(payment, requirements)         else 402   # R4 needs a settle later
6. SETTLE (I1)  facilitator.settle(...)  -- waits for confirmation else 402  # R5: must precede deliver
7. CACHE (M5)   set Cache-Control: no-store, private                          # R8
8. DELIVER      return the paid resource
```

Key properties:
- **Claim before verify/grant** (step 4) — kills replay/DGR=n. The on-chain nonce
  alone does not (it stops a second *settlement*, not a second *grant*).
- **Settle before deliver** (steps 6→8) — kills revert-grant. Never `return` the
  body before `settle` resolves successfully.
- **Bind before everything** (step 2) — kills cross-resource substitution.
- **no-store before deliver** (step 7) — kills cache leakage.

```js
const payment = parseXPayment(req.header("X-PAYMENT"));
const intent  = await verifyTypedPayment(payment, requirements);
if (intent.resourceId !== req.path)   return reply402(res);        // BIND
if (intent.expiresAt  <= Date.now())  return reply402(res);        // FRESH
const key = [intent.payId, intent.resourceId].join(":");
if (!(await claims.claim(key, ttlMs))) return rejectReplay(res);   // CLAIM
const v = await facilitator.verify(payment, normalizeForCdp(requirements));
if (!v.isValid) return reply402(res);                              // VERIFY
const s = await facilitator.settle(payment, normalizeForCdp(requirements));
if (!s.success) return reply402(res);                              // SETTLE
res.set("Cache-Control", "no-store, private");                     // CACHE
return grantPaidResponse(res, intent);                             // DELIVER
```

`normalizeForCdp` must preserve base58 for Solana (see `03-solana-money-safety.md`).

## Settlement binding (Attack I-B)

If you operate your own settlement contract (Permit2/EIP-3009 wrapper), the
caller must be the endorsed facilitator:

```solidity
require(msg.sender == witness.facilitator, "unauthorized settler");
```

Without it, any observer of the payment header preempts the nonce: payer charged,
buyer unserved.

## Confirmation depth (Attack I-A, P2 Corollary 10)

Under conservative execution with an honest facilitator the revert-grant
probability is bounded by the chain finality error. P2's Base calibration:

| Resource value | Recommended `k` |
|---|---|
| < $1 | `k ≥ 3` (or rely on a blocking settle, ~1s) |
| > $10 | `k ≥ 12` |

The hosted CDP facilitator's `settle` already blocks on confirmation; the risk
appears when developers bypass that wait "for latency."

## Dynamic pricing (`up-to` allowances, costly compute — I5)

Static "settle-first" is impossible when cost is unknown until execution ends
(LLM inference). Use one of (P1 §6.3):
- **Deferred delivery** — buffer the output, release only after settle confirms.
  Downgrades theft-of-service to mere griefing.
- **Two-phase reserve→commit** — escrow `V_max` before work; refund the unused
  remainder after. Prevents concurrent overdraft.
- **Failure-closed throttling** — enforce settlement-rate limits at *ingress*; a
  429 must mean denial-of-service, never denial-of-payment.
