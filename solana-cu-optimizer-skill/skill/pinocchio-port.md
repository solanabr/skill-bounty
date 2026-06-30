# Anchor → Pinocchio Port Guide

> Read when: a path is **proven hot** and Anchor-level wins ([anchor-tuning.md](anchor-tuning.md))
> are exhausted. For writing Pinocchio programs, delegate to
> [programs-pinocchio.md](../solana-dev/programs-pinocchio.md). Target crate: `pinocchio` **0.11.2**.

Pinocchio is `no_std` with a custom entrypoint and zero-copy account access — no Anchor
context machinery, no std allocator overhead. The `p-token` rewrite measured `transfer`
**4,645 → 76 CU** and `transfer_checked` **6,200 → 105 CU** (~95–98% reduction). That upside
is real, but you take on **all** account validation by hand.

## Decision gate — do NOT port unless all are true

- [ ] You have a **committed Mollusk baseline** showing this instruction is hot and on a
      critical path (high call frequency or near the CU ceiling).
- [ ] You applied patterns 1–6 from [patterns.md](patterns.md) and re-benched — the path is
      still hot.
- [ ] The CU win materially changes outcomes (unblocks the 200k/1.4M ceiling, or enables
      batching more work per tx). A win that no user feels is not worth the safety surface.
- [ ] You can re-implement and **re-test** every safety check Anchor was doing (owner,
      signer, discriminator, PDA, rent, arithmetic).

If any box is unchecked, stop. Optimize within Anchor or accept the cost.

## Port procedure (incremental, re-validated)

1. **Snapshot safety.** List every check Anchor performed for this instruction (from the
   `#[derive(Accounts)]` constraints and the handler). This becomes your manual checklist.
2. **New crate / instruction.** Create a `pinocchio`-based program (or a single instruction)
   alongside the Anchor one. Keep the Anchor version until parity is proven.
3. **Entrypoint + account parsing.** Use Pinocchio's entrypoint and parse accounts by index
   with zero-copy reads. Validate `is_signer`, `owner`, and keys explicitly.
4. **Re-implement checks by hand.** Owner == program id; signer present; PDA via
   `create_program_address` with the stored bump; discriminator/layout match; checked
   arithmetic (`checked_add`/`checked_sub`/`checked_mul`). See [rules/rust.md](../rules/rust.md).
5. **Bench after every step.** Re-run the Mollusk bencher; record ΔCU. Two-Strike Rule: if
   two attempts regress correctness or fail to improve CU, STOP and reassess.
6. **Parity test.** Run the same test fixtures against both the Anchor and Pinocchio versions
   and assert identical state transitions. Only then retire the Anchor version.
7. **Gate it.** Add the new instruction to the regression gate so its CU win is protected
   ([regression-gate.md](regression-gate.md)).

## What you must NOT lose in the port

| Anchor gave you for free | You must do manually in Pinocchio |
|---|---|
| Owner check (`Account<T>`) | Assert `account.owner() == program_id` |
| Signer check (`Signer`) | Assert `account.is_signer()` |
| Discriminator (8-byte) | Read/verify the discriminator yourself |
| PDA constraint (`seeds`/`bump`) | `create_program_address` + compare keys |
| Rent / `init` | Manual `create_account` CPI + rent-exempt check |
| Checked math (if you used it) | Keep using `checked_*` — never raw `+ - *` |

> **Security note:** the most common Pinocchio/native bug class is a *missing* check that
> Anchor used to enforce. Treat the port as a security-sensitive change and route the result
> through [security.md](../solana-dev/security.md). CU is never worth a missing owner/signer
> check.

---

**Next:** lock the win in [regression-gate.md](regression-gate.md).
