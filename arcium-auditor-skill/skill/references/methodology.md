# Arcium Audit Methodology

The full lifecycle. Run it in order; each phase feeds the next. This is the
"auditor lifecycle" wrapper around [audit-checklist.md](audit-checklist.md) — not a
quick code-skim.

## Phase 0 — Scope & recon

1. **Inventory circuits.** Grep the `#[encrypted]` module for every `#[instruction]`
   fn. List each one — this is your audit unit.
2. **Map each circuit to its trio.** For circuit `NAME`, locate:
   - `init_NAME_comp_def` (init), the queue handler (builds args + `queue_computation`),
     and `#[arcium_callback(encrypted_ix = "NAME")]` (callback).
   - **Any circuit fn missing a callback, or any callback missing `verify_output`,
     is an immediate finding — record it before deeper review.**
3. **Note the trust assets.** For each computation, which accounts move funds or
   mutate persisted encrypted state? Those are your high-value targets.
4. **Read the README / threat model** if present; note documented assumptions
   (resolver authority, admin powers, oracle source). Undocumented authority is a
   finding category of its own.

## Phase 1 — Per-computation review

For each trio, walk the 9 checks in [audit-checklist.md](audit-checklist.md) in this
order (cheapest-to-detect first):

1. Macro-string consistency across all five sites (grep `NAME`).
2. ArgBuilder order/type vs circuit signature (check 1).
3. `.account()` offset vs live struct layout — recompute by hand (check 2).
4. Circuit math: u128 intermediates + underflow guards + reveal boundary (checks 6,
   and [circuit-pitfalls.md](circuit-pitfalls.md)).
5. Plaintext↔ciphertext fund binding (check 7).
6. Callback trust chain: `verify_output`, queue-time constraints, three-way order
   (checks 3, 4 — [callback-trust-model.md](callback-trust-model.md)).
7. Abort-path lock clearing + rent floor (checks 5, 9).
8. State-init nonce/retry logic (check 8).

## Phase 2 — Cross-cutting review

- **Comp-def supply chain:** `CircuitSource` pinning (hash + content-addressed URL).
- **Oracle/external authority:** feed-id pinning, staleness window, signature
  verification path.
- **Authority surfaces:** who can resolve/cancel/sweep? Confirm `Signer` + whitelist
  / upgrade-authority gating on every privileged public instruction.
- **Solvency invariant:** does `vault == Σ pools` hold across place/exit/resolve/
  claim? Trace fee withholding and rounding.

## Phase 3 — Test-gap analysis

Read the program's test suite. **Absence of a test for a known Arcium class is a
reportable gap**, not just a smell. Expect to see (and flag if missing):

- double-claim / double-refund / double-exit / double-sweep rejection;
- vault fully-drains-and-no-more (conservation);
- arithmetic overflow boundary (the u64-wrap vs u128 case);
- authority gating negatives (non-resolver resolve, loser claim, non-creator cancel);
- fee precision / rounding;
- MPC abort → lock-clear → retry path.

## Phase 4 — Report

Write findings with [report-template.md](report-template.md). For each: severity
(value-at-risk × reachability), location, the Arcium-specific reasoning, a concrete
failure scenario, and remediation. Hand the *fix* to the `arcium` build skill rather
than redesigning in the report.

## Severity calibration (Arcium-specific notes)

- **Silent-failure classes (checks 1, 2, 8)** are easy to underrate — there is no
  error, so they survive happy-path testing. Rate by the damage of the wrong result,
  not the likelihood of noticing.
- A **bare callback account is not a finding** if its queue-time binding is sound
  (check 3). Verify the queue side before writing it up.
- A **lock strand (check 5)** is High even if funds are eventually recoverable via a
  refund path — it is a DoS on the affected market/position.
