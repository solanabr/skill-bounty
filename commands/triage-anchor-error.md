# Triage Anchor Error

Use this command for Anchor `custom program error`, `Constraint*`, IDL mismatch,
or failing `anchor test` output.

## Steps

1. Read `skill/anchor-errors.md`.
2. Identify the named error from logs or IDL.
3. Locate the account constraint or instruction that produced it.
4. Compare program-side constraints with client account derivation.
5. Patch minimally.
6. Add a focused regression test.

## Common Commands

```bash
anchor test
anchor test -- --grep "<test name>"
anchor build
```

## Output Template

```markdown
Anchor error:

Failing account/constraint:

Why it fails:

Patch:

Test:
```
