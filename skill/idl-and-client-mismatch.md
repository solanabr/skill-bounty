# IDL And Client Mismatch

Client/IDL drift is common after Anchor program changes. It often causes account
ordering, naming, or serialization bugs even when TypeScript compiles.

## Symptoms

- Local tests pass but frontend fails.
- Error appears after deploying a new program version.
- Anchor client complains about missing accounts or unknown instruction.
- Program logs show wrong account type or wrong discriminator.
- Transaction has account metas in unexpected order.

## Checks

- Compare deployed program ID to client constants.
- Compare IDL used by frontend/tests to generated IDL from current source.
- Inspect instruction account names in IDL.
- Check whether account names changed from snake_case to camelCase.
- Confirm generated TypeScript types were rebuilt.
- Verify package lock is not pinning an old IDL artifact.

## Fix Pattern

1. Regenerate IDL from current program source.
2. Update generated client/types.
3. Update instruction builder account names.
4. Add a test that builds the same instruction as the frontend.
5. Simulate and verify logs.

## Anchor Commands

```bash
anchor build
anchor idl parse -f programs/<program>/src/lib.rs > target/idl/<program>.json
anchor test
```

For monorepos, use the project's established build commands rather than
inventing a new generation path.

## Response Template

```markdown
Root cause:
The frontend is using an older IDL where the instruction expects `vault`, while
the deployed program now expects `treasuryVault`. The generated client builds
the account map incorrectly, so the program receives the wrong account.

Fix:
Regenerate the IDL and TypeScript client, update the account map, and add a
simulation test for the frontend instruction builder.
```
