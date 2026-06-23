---
name: audit-oracle-usage
description: Scan the codebase for oracle reads/posts (Pyth + Switchboard) and report unsafe patterns — staleness, confidence, exponent, single-source, same-block manipulation, account substitution, low quorum, last-known fallback — with severity and concrete fixes.
---

# /audit-oracle-usage

Audit `$ARGUMENTS` (a path, or the whole repo if empty) for unsafe oracle usage.

## Steps

1. Load the oracle skill's `attack-vectors.md` and `safety-patterns.md`.
2. **Find every price touch.** Search for:
   - Pyth: `get_price_unchecked`, `get_price_no_older_than`, `PriceUpdateV2`, `get_feed_id_from_hex`, `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ`, `@pythnetwork/pyth-solana-receiver`
   - Switchboard: `PullFeedAccountData`, `QuoteVerifier`, `.value(`, `get_value(`, `is_result_vaild`, `@switchboard-xyz/on-demand`
   - General: `hermes`, `feed_id`, `hex_id`, `oracle`, `price`
3. For each hit, walk the **audit checklist** in `attack-vectors.md`.
4. For non-trivial codebases, delegate deep analysis to the **oracle-security-reviewer** agent.
5. Emit the findings table (severity · location · vector · missing control · fix), then a summary with the
   single highest-priority fix.

## Rules

- Read-only. Report and recommend; do not edit unless the user explicitly asks.
- Cite `file:line` for every finding.
- Flag any value-extracting path (liquidation/borrow/swap pricing/settlement) lacking a staleness or
  confidence gate as **Critical**, first.
- Scope to oracle-specific issues; defer generic program-security to safe-solana-builder / trailofbits and note the handoff.
