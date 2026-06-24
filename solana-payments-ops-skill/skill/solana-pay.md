# Solana Pay

Use this file for Solana Pay URLs, QR codes, payment links, transaction requests, Commerce Kit, and checkout UX.

## Choose The Integration

| Situation | Prefer |
|---|---|
| Static payment request, QR code, simple checkout | Solana Pay URL or Commerce Kit payment button |
| Custom UI with wallet connection and token selection | Commerce Kit primitives or React package |
| Server must build the transaction with dynamic accounts or instructions | Solana Pay transaction request |
| Support needs reliable order matching | Unique reference per payable order |
| High-value or regulated flow | Human-reviewed server policy plus post-payment verification |

## URL Requirements

For stablecoin payment URLs:

- Set `recipient` to the merchant receiving wallet.
- Set `splToken` to the exact mint.
- Set `amount` in token minor units. USDC uses 6 decimals.
- Use `reference` for order tracking.
- Use `memo` only for non-sensitive operational context.
- Keep `label` and `message` user-facing, short, and non-secret.

Never put secrets, customer PII, or internal authorization tokens in a payment URL.

## Reference Keys

Reference keys are the primary operational join between the Solana transaction and the merchant order. Use one or more unique references per payable order.

Rules:

- Generate before presenting the payment request.
- Store the reference with the order, expected mint, expected amount, and recipient.
- Reject signatures that contain the reference but do not match mint, token program, recipient, and amount policy.
- Allow exact overpayment/underpayment handling only if the product has a written policy.

## Transaction Requests

Use transaction requests when the server must return a transaction to the wallet. Add an explicit human-review gate before mainnet code that:

- Adds extra instructions beyond payment.
- Creates or closes accounts.
- Uses a fee payer different from the signer.
- Touches Token-2022 extensions such as transfer hooks or fees.
- Changes the user's token account state beyond the intended transfer.

## Commerce Kit

Commerce Kit is useful when the team wants drop-in payment UI, wallet connection, token selection, or framework-agnostic primitives. Treat beta APIs as change-prone and pin exact package versions in production apps.

## UX Checks

- Show asset name, mint or verified token badge, amount, merchant label, and network.
- Explain whether the user must pay SOL fees or whether the merchant sponsors fees.
- Show a clear pending state after wallet signature.
- Do not mark paid until backend verification passes.
- Provide a support reference that maps to internal order ID and public signature.

