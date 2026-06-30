# Wallet Integration Checklist

## Supported Wallets

- [ ] Supported wallets are listed and tested.
- [ ] Wallet adapter state is handled for connected, disconnected, connecting, reconnecting, and error states.
- [ ] UI does not assume a wallet is connected before checking public key state.
- [ ] Network/cluster mismatch is visible to the user.
- [ ] User can safely disconnect or switch wallets.

## Signing Flow

- [ ] The app clearly explains what the user is signing.
- [ ] Message signing and transaction signing are separated.
- [ ] No blind signing is encouraged.
- [ ] The app does not request broad or repeated signatures without user intent.
- [ ] The app does not ask for seed phrases, private keys, or wallet recovery information.

## Transaction Approval UX

- [ ] The user sees the action, amount, token, destination, and fee expectations before approving.
- [ ] Errors from wallet rejection are handled cleanly.
- [ ] The app does not show success until confirmation criteria are met.
- [ ] Duplicate clicks cannot submit duplicate transactions.
- [ ] User-visible state can recover after wallet popup close, reload, or timeout.

## Account And Token Checks

- [ ] Token mint addresses are fixed or validated.
- [ ] Associated token accounts are checked before use.
- [ ] Account owners are verified where relevant.
- [ ] Program IDs are environment-specific and not silently overridden by the client.
- [ ] Any delegated authority or approval flow is explained to the user.
