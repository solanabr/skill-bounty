# Resources

Curated links for Solana fiat rails integration. Source-of-truth documentation first.

---

## Nigeria — Payment Providers

### Monnify (Moniepoint)

- [Monnify Developer Docs](https://developer.monnify.com/)
- [Disbursement API Reference](https://developer.monnify.com/api#tag/Disbursements)
- [Collection (Virtual Account) API](https://developer.monnify.com/api#tag/Reserved-Accounts)
- [Webhook Events Reference](https://developer.monnify.com/webhooks)
- [Sandbox Portal](https://sandbox.monnify.com/)
- [Bank Codes List](https://developer.monnify.com/bank-codes) — complete CBN bank code list

### Paystack

- [Paystack API Reference](https://paystack.com/docs/api/)
- [Transfers API](https://paystack.com/docs/transfers/)
- [Transfer Recipients](https://paystack.com/docs/transfers/creating-a-transfer-recipient/)
- [Webhooks Guide](https://paystack.com/docs/payments/webhooks/)
- [Dashboard](https://dashboard.paystack.com/)

### Flutterwave

- [Flutterwave API Docs](https://developer.flutterwave.com/docs)
- [Transfer to Bank (NGN)](https://developer.flutterwave.com/docs/collecting-payments/transfers)
- [Webhook Reference](https://developer.flutterwave.com/docs/webhooks)
- [Dashboard](https://dashboard.flutterwave.com/)

### OPay

- [OPay Merchant API Docs](https://developers.opayweb.com/)
- [Transfer to Wallet](https://developers.opayweb.com/#transfer-to-wallet)
- [Transfer to Bank](https://developers.opayweb.com/#transfer-to-bank)

### PalmPay

- [PalmPay Developer Portal](https://developer.palmpay.ng/)
- Note: PalmPay's public developer docs are limited; most integrations require direct merchant agreement

---

## Brazil — PIX

### Banco Central do Brasil (Primary Source)

- [PIX Official Documentation (BCB)](https://www.bcb.gov.br/estabilidadefinanceira/pix) (Portuguese)
- [PIX API Specification (DICT)](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/API-Recebimento-v1.html) — the normative spec all PSPs must implement
- [Manual PIX (PDF, Portuguese)](https://www.bcb.gov.br/content/estabilidadefinanceira/forumpagamentos/2021_09/Padrao_Mensagens_PIX.pdf)

### Gerencianet / Efí Bank (Recommended Starting PSP)

- [Efí Bank Developer Docs](https://dev.efipay.com.br/docs/api-pix/credenciais) (Portuguese + English)
- [PIX Charge (cob) API](https://dev.efipay.com.br/docs/api-pix/cobrancas-imediatas)
- [PIX Outbound Transfer API](https://dev.efipay.com.br/docs/api-pix/enviando-pix)
- [Webhook Configuration](https://dev.efipay.com.br/docs/api-pix/webhook)
- [SDK Node.js](https://github.com/efipay/sdk-node-apis-efi)
- [Sandbox Portal](https://cobrancas-h.efipay.com.br/)

### Pagar.me (Stone)

- [Pagar.me API Reference](https://docs.pagar.me/reference/)
- [PIX Integration Guide](https://docs.pagar.me/docs/pix)

### Asaas

- [Asaas API Docs](https://docs.asaas.com/)
- [PIX Collection](https://docs.asaas.com/reference/create-pix-charge)

---

## Solana — On-Chain Side

### RPC & Confirmation

- [Solana JSON RPC API](https://solana.com/docs/rpc)
- [Transaction Confirmation Guide](https://solana.com/docs/advanced/confirmation)
- [Commitment Levels Explained](https://solana.com/docs/rpc#commitment)
- [Helius Enhanced Webhooks](https://docs.helius.dev/webhooks-and-websockets/what-are-webhooks) — recommended for on-chain confirmation events
- [QuickNode Streams](https://www.quicknode.com/docs/solana/streams) — alternative real-time confirmation

### USDC on Solana

- [Circle USDC on Solana](https://developers.circle.com/stablecoins/usdc-on-solana)
- [USDC Token Mint Address](https://solana.fm/address/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v) (Mainnet)
- [SPL Token Program Docs](https://spl.solana.com/token)
- [@solana/spl-token SDK](https://github.com/solana-labs/solana-program-library/tree/master/token/js)

### USDG on Solana

- [Perena USDG Docs](https://docs.perena.org/)
- Note: USDG is a newer stablecoin — verify current Solana mint address against official Perena docs before hardcoding

---

## Compliance & Regulatory

### Nigeria

- [CBN Payment System Vision 2025](https://www.cbn.gov.ng/payments/payments.asp)
- [CBN KYC Manual (PDF)](https://www.cbn.gov.ng/out/2013/ccd/revised%20kyc%20manual%2023052013.pdf)
- [NFIU STR/SAR Guidelines](https://www.nfiu.gov.ng/)
- [EFCC AML Resources](https://www.efcc.gov.ng/efcc/control/index)

### Brazil

- [BCB PIX Regulation](https://www.bcb.gov.br/estabilidadefinanceira/pix/legislacao_e_regulamentacao)
- [COAF AML Guidelines](https://www.gov.br/coaf/pt-br)
- [Receita Federal Crypto Reporting](https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2021/marco/declaracao-de-criptoativos)

### Sanctions Screening

- [OFAC SDN List API](https://ofac.treasury.gov/sanctions-list-service)
- [Chainalysis KYT](https://www.chainalysis.com/chainalysis-kyt/) — on-chain transaction screening
- [TRM Labs](https://www.trmlabs.com/) — alternative blockchain intelligence
- [Elliptic](https://www.elliptic.co/) — another alternative

---

## FX Rates

- [Jupiter Price API](https://station.jup.ag/docs/apis/price-api-v2) — USDC/SOL rates on-chain
- [CoinGecko API](https://www.coingecko.com/api/documentation) — USDC/NGN and USDC/BRL rates (free tier available)
- [Exchange Rate API](https://www.exchangerate-api.com/) — fiat-to-fiat rates (NGN/BRL/USD)

---

## Libraries & SDKs

| Library | Language | Use |
|---------|----------|-----|
| `@solana/kit` | TypeScript | Solana client — preferred |
| `@solana/web3.js` | TypeScript | Solana client — legacy, still widely used |
| `@solana/spl-token` | TypeScript | SPL token transfers |
| `axios` | TypeScript/JS | HTTP client with https agent support (needed for PIX mTLS) |
| `fastest-levenshtein` | TypeScript | Name similarity matching for bank account verification |
| `node-cron` | TypeScript | Reconciliation job scheduling |
| `sequelize` / `prisma` | TypeScript | ORM for payout state machine |
| `gerencianet` | Node.js | Official Efí Bank SDK (wraps mTLS complexity) |

---

## Version References (June 2026)

| Component | Version / Status |
|-----------|-----------------|
| Monnify API | v2 (disbursements), v1 (collections) |
| Paystack API | v1 |
| Flutterwave API | v3 |
| PIX API (BCB spec) | v2 |
| Gerencianet/Efí SDK | `gerencianet` npm package |
| USDC Solana Mint | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` |
| @solana/kit | Latest stable (see npm) |
