# Authority And Custody

Use this when reviewing launch keys, signer roles, multisig, and post-launch authority state.

## Authority Checklist

- **Mint authority**: decide whether new supply can ever be minted. If not, revoke after final minting and verify on-chain.
- **Freeze authority**: if retained, document when it can be used and who approves it. If not needed, revoke before public liquidity.
- **Metadata update authority**: use multisig or a governed authority; avoid single hot-wallet control.
- **Token-2022 extension authorities**: map each extension to its authority and revocation or governance plan.
- **Program upgrade authority**: if custom programs are part of launch, document upgrade authority, timelock, and audit path.

## Custody Pattern

Prefer a role-separated setup:

- deployer or build signer for rehearsals only
- treasury multisig for funds
- metadata authority multisig
- emergency authority with strict scope
- hardware-backed signers for production approvals
- clear signer rotation and backup plan

## Verification Steps

1. List every signer and authority by public key.
2. Confirm no private keys or keypair files are stored in the repo, CI logs, shell history, or deploy scripts.
3. Rehearse authority changes on devnet.
4. Save transaction signatures for final mint, authority set, and authority revoke actions.
5. Re-read on-chain state after each authority change.

## Red Flags

- Mint authority retained without a supply policy.
- Freeze authority controlled by a single hot wallet.
- Metadata can be changed after liquidity with no public governance.
- Token-2022 extension authorities are omitted from the launch checklist.
- "We will revoke later" without a scheduled transaction and verification owner.

## Primary Sources

- SPL Token program docs: https://spl.solana.com/token
- SPL Token-2022 docs: https://www.solana-program.com/docs/token-2022
