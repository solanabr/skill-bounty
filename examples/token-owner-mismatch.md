# Example: Token Owner Mismatch

## Input

```text
Program Tokenkeg... invoke [2]
Program log: Error: owner does not match
Program Tokenkeg... failed: custom program error: 0x4
```

## Diagnosis

The token program rejected the transfer because the authority does not own or
control the source token account. The parent program may be passing a wallet
where a PDA authority is required, or the ATA may have been derived for the wrong
owner.

## Checks

- Fetch source token account owner.
- Compare with authority account.
- If authority is a PDA, verify signer seeds.
- Confirm token program is SPL Token vs Token-2022 consistently.

## Fix

Use the correct token account authority and include signer seeds for PDA-owned
accounts:

```rust
let signer_seeds: &[&[&[u8]]] = &[&[
    b"vault_authority",
    mint.key().as_ref(),
    &[ctx.bumps.vault_authority],
]];

token::transfer(
    CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_accounts,
        signer_seeds,
    ),
    amount,
)?;
```
