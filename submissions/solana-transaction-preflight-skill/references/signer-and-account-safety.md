# Signer And Account Safety

Signer and writable-account review catches many transaction-level mistakes before a wallet prompt.

## Signers

- List every required signer and why it is needed.
- Check whether the signer set matches the user's custody model.
- Prefer hardware wallets, multisig, or policy-controlled signing for treasury and authority accounts.
- Flag unexpected signer additions as high severity.
- Never ask the user to paste private keys or raw keypair files.

## Writable Accounts

- Count writable accounts and explain why each category is writable.
- Flag writable treasury, mint authority, program upgrade authority, or governance accounts if the purpose does not require them.
- Confirm new token accounts and associated token accounts are either pre-created or created by the transaction.
- Check whether lookup tables hide important writable accounts from a human reviewer.

## Agent Output

Create a signer table and a writable-account summary. If the exact account list is missing, state that the transaction is not ready for signing review.
