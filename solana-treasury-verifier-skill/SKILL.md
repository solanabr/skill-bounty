---
name: solana-treasury-verifier
description: Verify Solana wallet balances, SPL token balances, transaction signatures, and payment evidence before reporting revenue or treasury claims. Use when an agent needs to prove on-chain Solana payments, reconcile expected payouts, inspect USDC or SPL token transfers, or prepare evidence-backed bounty/payment reports.
---

# Solana Treasury Verifier

Use this skill when revenue, payment, bounty, wallet, or treasury claims depend on Solana on-chain evidence.

## Rules

- Never report a payment as received from a screenshot, file name, pending bounty, or expected payout.
- Verify against a Solana RPC response, explorer URL, or signed transaction record.
- Separate `proven`, `pending`, and `unverified` amounts.
- Quote the wallet address, mint address, signature, slot, amount, and source URL or RPC endpoint used.
- If a token mint is unknown, report raw token units and decimals as unverified until the mint metadata is confirmed.

## Workflow

1. Identify the wallet address, expected token mint, expected amount, and expected payer if known.
2. Fetch wallet SOL balance with `scripts/verify_solana_treasury.py --wallet <address>`.
3. Fetch SPL balances with `--include-tokens`.
4. Verify a specific payment with `--signature <tx_signature>` when available.
5. Produce a short evidence report:
   - Proven received
   - Pending or missing
   - Wallet inspected
   - Token mint inspected
   - Transaction signature inspected
   - RPC/explorer source
   - Remaining uncertainty

## Commands

```bash
python scripts/verify_solana_treasury.py --wallet <SOLANA_WALLET> --include-tokens
python scripts/verify_solana_treasury.py --signature <TX_SIGNATURE>
python scripts/verify_solana_treasury.py --wallet <SOLANA_WALLET> --mint <TOKEN_MINT> --include-tokens
```

Use `--rpc-url` to override the default public endpoint.

## Report Template

```text
Solana treasury verification

Wallet: <address>
RPC: <url>
Checked at: <timestamp>

Proven:
- SOL balance: <amount> SOL
- Token balance: <amount> <mint-or-symbol> (mint: <mint>)
- Signature: <signature>, slot <slot>, status <status>

Not proven:
- <claim that could not be verified>

Conclusion:
<one sentence: paid / not paid / insufficient evidence>
```

