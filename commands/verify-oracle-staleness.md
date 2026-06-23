---
name: verify-oracle-staleness
description: Fast pass/fail check that every oracle price read in the codebase enforces a staleness bound and a confidence gate — flags any read using an unchecked getter or missing a maximum_age / max_staleness.
---

# /verify-oracle-staleness

A focused, fast subset of `/audit-oracle-usage`: confirm every price read is staleness- and
confidence-gated. Scope to `$ARGUMENTS` (path) or the whole repo.

## Steps

1. Find every price read (see the search terms in `/audit-oracle-usage`).
2. For each, check:
   - **Staleness:** a `maximum_age` (Pyth) / `max_staleness` (Switchboard `get_value`) / `.max_age(..)`
     (`QuoteVerifier`) is passed — and is not so large it never triggers.
   - **Confidence:** a `conf`/`std_dev` gate exists before the price is used.
   - **Unchecked getters:** flag every `get_price_unchecked` and every `PullFeedAccountData::value(..)` /
     raw-field read that lacks an explicit staleness check.
3. Emit a compact **PASS / FAIL** summary: one line per read with ✓/✗ for staleness and confidence, then a
   total. Any ✗ on a value-extracting path = overall FAIL.

## Rules

- Read-only, fast, deterministic. This is a gate you can run in CI, not a deep audit.
- For anything failing, point to `safety-patterns.md` §1 (staleness) / §2 (confidence) and suggest
  `/add-price-feed` or the oracle-integration-engineer to fix.
