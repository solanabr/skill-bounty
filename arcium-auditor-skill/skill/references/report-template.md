# Arcium Audit Report Template

Use this skeleton to produce the deliverable. Keep findings concrete: every one
needs a reproducible failure scenario and an Arcium-specific rationale, not a
generic "consider validating input".

## Severity rubric

Severity = **value-at-risk × reachability**.

| Severity | Meaning |
|----------|---------|
| Critical | Direct fund theft / forged MPC output / auth bypass, reachable by any caller |
| High | Fund mispayment, silent state corruption, or permanent lock/DoS |
| Medium | Conditional loss, liveness edge case, missing range validation |
| Low | Build/deploy blocker, hardening, defense-in-depth |
| Info | Style, gas/CU, documentation gaps |

Likelihood modifiers: **silent-failure** classes (ArgBuilder, offset, nonce-init)
keep their severity even at low likelihood — they survive happy-path tests.

---

## Report skeleton

```markdown
# Security Audit — <Program Name> (Arcium MXE)

**Scope:** commit <hash>, program `<id>`, circuits `<list of #[instruction] fns>`
**Auditor:** <name>  **Date:** <date>
**Methodology:** Arcium-auditor 9-check pass (see appendix) + test-gap analysis.

## Summary
<1 paragraph: what the program does, the encryption model used (Shared/Mxe/reveal),
overall posture, finding counts by severity.>

| ID | Title | Severity | Status |
|----|-------|----------|--------|
| F-01 | Missing `verify_output` in claim callback | Critical | Open |
| F-02 | `.account()` offset not pinned to struct layout | High | Open |
| ... | | | |

## Findings

### F-01 — <Title>  (Severity: Critical)
**Location:** `path/file.rs:Ln` (and the circuit/queue/callback site involved)
**Check:** #<n> — <name> (from the 9-check checklist)
**Description:** <what is wrong, in Arcium terms — reference the trust model / circuit
rule it violates.>
**Failure scenario:** <concrete inputs/state → wrong output/loss. Be specific:
"attacker calls X with Y, the callback credits Z to an account they control".>
**Impact:** <funds at risk / scope of corruption / who is affected.>
**Recommendation:** <the fix; hand detailed remediation to the `arcium` build skill.>

### F-02 — ...

## Test-gap analysis
<Classes with no coverage: double-claim, vault-drain conservation, overflow boundary,
authority negatives, abort/retry. Each missing test is a finding (usually Low–Medium
unless it hides an exploitable path).>

## Appendix — Checklist coverage
| # | Check | Result |
|---|-------|--------|
| 1 | ArgBuilder order/type fidelity | ✅ / ⚠ F-xx |
| 2 | `.account()` offset drift | ... |
| 3 | Callback identity trust root | ... |
| 4 | Three-way callback ordering | ... |
| 5 | Abort-path lock clearing | ... |
| 6 | In-circuit overflow/underflow | ... |
| 7 | Plaintext↔ciphertext binding | ... |
| 8 | Nonce/first_bet retry init | ... |
| 9 | Rent-exempt floor on vault drain | ... |
| + | verify_output / supply chain / oracle / macros | ... |
```

## Writing tips

- **Name the check.** Tie every finding to one of the 9 (or a supporting check) so
  the reader sees the systematic coverage.
- **Show the trust violation, not just the line.** "callback has unchecked `user`"
  is wrong on its own; "callback `user` was never bound to the position owner at
  queue time, so any caller redirects the payout" is the finding.
- **Distinguish defended patterns from bugs.** If the program already guards a class
  (u128 math, lock-clear on abort, offset comment + test), record it as ✅ in the
  appendix — a clean audit is a result, not a blank page.
