# Compute budget basics — and the redundant-vs-load-bearing line

## Telling redundant from load-bearing

A check is **redundant** (safe to remove) only if something else in the same transaction, enforced *before* the handler body runs, already guarantees the same thing. The clearest case is an Anchor account constraint (`has_one`, `constraint =`, `owner =`, `signer`) duplicated by a manual `if` in the handler body — the constraint runs during account validation, before your code executes, so the manual copy is provably redundant.

A check is **load-bearing** (never remove) if:
- It's the *only* place that property is enforced (e.g., a manual check because the constraint system can't express this particular invariant)
- It guards against integer overflow/underflow, even if "it probably won't happen in practice"
- It validates a PDA's seeds/bump, a signer, or account ownership, and isn't already covered by an Anchor constraint
- You're not sure — in which case, treat it as load-bearing until you can confirm otherwise

When in doubt, leave it in and say explicitly: "I left this check in because I couldn't confirm it's covered elsewhere — worth a second look from whoever owns this program's security review."

## Compute budget limits — verify against current docs, don't trust hardcoded numbers

Solana's default and maximum compute-unit limits per transaction, and the default heap size, have changed across Solana versions and are the kind of fact that goes stale fast. Rather than hardcoding specific numbers here that might be wrong by the time you read this:

- If solana-ai-kit's `ext/solana-dev` skill (Solana Foundation's official dev skill) is available, check there first — it's kept current with the Solana Foundation's own docs.
- Otherwise, check the current Solana docs directly (search for "Solana compute budget" or "ComputeBudgetProgram") before stating a specific CU limit or heap size as fact to the user.
- If you need to request a higher compute-unit limit or additional heap frame for a transaction, that's done via `ComputeBudgetProgram` instructions (`set_compute_unit_limit`, `request_heap_frame`) added to the transaction — but confirm current syntax against the docs rather than assuming it's unchanged.

This skill's job is to keep instruction-level CU usage minimal in the first place, not to be the source of truth for the network's current budget parameters.
