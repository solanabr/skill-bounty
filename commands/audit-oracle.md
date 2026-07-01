---
description: "Run the oracle security audit checklist against Pyth/Switchboard reads in the current project"
---

# Command: /audit-oracle

Runs the oracle security audit checklist against the current project's oracle integration.

## Usage
```
/audit-oracle
/audit-oracle --file programs/src/instructions/borrow.rs
/audit-oracle --strict  (treats medium findings as high)
```

## What it does

1. Reads `../skill/SKILL.md` and loads `../agents/oracle-auditor.md`
2. Scans the codebase for oracle account reads (grep for `get_price`, `PriceUpdateV2`, `PullFeedAccountData`, `pyth`, `switchboard`)
3. Runs the six-step audit protocol from `../agents/oracle-auditor.md`
4. Outputs a structured findings report with severity ratings and specific code fix recommendations

## Expected output

```
Oracle Audit — [n] files scanned

CRITICAL (0) HIGH (1) MEDIUM (2) LOW (1) INFO (1)

[HIGH] Missing confidence interval check — src/instructions/liquidate.rs:47
  price.price used directly; conf not read. Borrowers can be liquidated
  on artificially wide-spread prices during high volatility.
  Fix: use get_confidence_bounded_price() from ../skill/confidence.md

[MEDIUM] Same max_age for liquidations and deposits — src/state/oracle.rs:12
  MAX_AGE_SECONDS = 60 applied to all operations.
  Fix: use MAX_AGE_LIQUIDATIONS = 10 for liquidation paths.

...
```
