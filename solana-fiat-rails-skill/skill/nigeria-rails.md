# Nigeria Payment Rails

Local fiat payment integration patterns for Solana builders disbursing USDC/USDG proceeds to Nigerian bank accounts and mobile wallets. Covers Monnify, Paystack, Flutterwave, OPay, and PalmPay.

---

## Provider Decision Matrix

| Provider | Best For | Weakness | Settlement |
|----------|----------|----------|------------|
| Monnify (Moniepoint) | Bulk NGN disbursements, vendor/rider payouts | Sandbox approval required | T+0 to T+1 to bank |
| Paystack | Virtual account collections, card payments | Transfer API has daily limits per business tier | T+1 to bank |
| Flutterwave | Pan-African multi-currency, cross-border | Higher fee on small transfers | T+1 to bank |
| OPay | Last-mile wallet-to-wallet, unbanked users | No sandbox; live API only | Instant (OPay to OPay) |
| PalmPay | Mobile money wallet payouts | Smaller developer community | Instant (PalmPay to PalmPay) |

---

## Monnify

### Authentication

Monnify uses Basic Auth for token exchange, then Bearer for API calls.

```typescript
// Token fetch — cache this; it expires in 3600s
async function getMonnifyToken(): Promise<string> {
  const credentials = Buffer.from(
    `${process.env.MONNIFY_API_KEY}:${process.env.MONNIFY_SECRET_KEY}`
  ).toString('base64');

  const res = await fetch('https://api.monnify.com/api/v1/auth/login', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await res.json();
  if (!data.requestSuccessful) {
    throw new Error(`Monnify auth failed: ${data.responseMessage}`);
  }
  return data.responseBody.accessToken;
}
```

Sandbox base URL: `https://sandbox.monnify.com`  
Production base URL: `https://api.monnify.com`

### Disbursement — Single Transfer

```typescript
interface MonnifyTransferPayload {
  amount: number;           // in NGN
  reference: string;        // your idempotency key — must be unique per transfer
  narration: string;        // appears on recipient's bank statement
  destinationBankCode: string;
  destinationAccountNumber: string;
  currency: 'NGN';
  sourceAccountNumber: string;  // your Monnify wallet account number
  destinationAccountName?: string;  // optional but helps catch account mismatches early
}

async function initiateSingleTransfer(
  token: string,
  payload: MonnifyTransferPayload
): Promise<{ status: string; transactionReference: string }> {
  const res = await fetch(
    'https://api.monnify.com/api/v2/disbursements/single',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await res.json();
  // SUCCESS_IN_PROGRESS means accepted for processing, not yet settled
  // SUCCESS means instantly settled (usually intra-bank)
  if (!data.requestSuccessful) {
    throw new Error(`Transfer failed: ${data.responseMessage} [${data.responseCode}]`);
  }
  return {
    status: data.responseBody.status,       // SUCCESS | SUCCESS_IN_PROGRESS | FAILED
    transactionReference: data.responseBody.transactionReference,
  };
}
```

**Critical:** `reference` is your idempotency key. If you re-submit the same reference, Monnify returns the original result without double-paying. Generate it as `${userId}-${payoutBatchId}-${timestamp}` and store it before calling the API, not after.

### Disbursement — Bulk Transfer

Use bulk when disbursing to ≥ 2 recipients in the same cycle (vendor payouts, rider earnings, etc.).

```typescript
interface BulkTransactionItem {
  amount: number;
  reference: string;
  narration: string;
  destinationBankCode: string;
  destinationAccountNumber: string;
  currency: 'NGN';
}

async function initiateBulkTransfer(
  token: string,
  title: string,
  sourceAccount: string,
  transactions: BulkTransactionItem[]
): Promise<{ batchReference: string; totalAmount: number }> {
  const res = await fetch(
    'https://api.monnify.com/api/v2/disbursements/batch',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title,
        batchReference: `batch-${Date.now()}`,
        narration: title,
        sourceAccountNumber: sourceAccount,
        currency: 'NGN',
        onValidationFailure: 'CONTINUE', // or BREAK — CONTINUE skips invalid entries
        notificationInterval: 25,         // webhook after every 25% of batch processed
        transactionList: transactions,
      }),
    }
  );

  const data = await res.json();
  if (!data.requestSuccessful) {
    throw new Error(`Bulk transfer failed: ${data.responseMessage}`);
  }
  return {
    batchReference: data.responseBody.batchReference,
    totalAmount: data.responseBody.totalAmount,
  };
}
```

### Account Name Verification (Do This Before Every Payout)

Prevents paying wrong accounts. Monnify charges ₦0 for this call.

```typescript
async function verifyAccountName(
  token: string,
  accountNumber: string,
  bankCode: string
): Promise<{ accountName: string; accountNumber: string }> {
  const params = new URLSearchParams({ accountNumber, bankCode });
  const res = await fetch(
    `https://api.monnify.com/api/v1/disbursements/account/validate?${params}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const data = await res.json();
  if (!data.requestSuccessful) {
    throw new Error(`Account verify failed: ${data.responseMessage}`);
  }
  return data.responseBody;
}
```

### Webhook Handling

Monnify signs webhook payloads with HMAC-SHA512 using your secret key. **Always verify before processing.**

```typescript
import * as crypto from 'crypto';

function verifyMonnifyWebhook(
  rawBody: string,     // unparsed request body as string
  signature: string,   // value of monnify-signature header
  secretKey: string
): boolean {
  const computed = crypto
    .createHmac('sha512', secretKey)
    .update(rawBody)
    .digest('hex');
  // timing-safe compare to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(computed, 'hex'),
    Buffer.from(signature, 'hex')
  );
}

// Express/Fastify handler example
async function handleMonnifyWebhook(req: Request, res: Response) {
  const signature = req.headers['monnify-signature'] as string;
  const rawBody = req.rawBody; // must capture raw body BEFORE json parsing

  if (!verifyMonnifyWebhook(rawBody, signature, process.env.MONNIFY_SECRET_KEY!)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const event = JSON.parse(rawBody);
  const { eventType, eventData } = event;

  // Idempotency: check if we've already processed this reference
  const alreadyProcessed = await db.payoutEvents.findOne({
    where: { reference: eventData.reference, eventType },
  });
  if (alreadyProcessed) {
    return res.status(200).json({ message: 'Already processed' });
  }

  switch (eventType) {
    case 'SUCCESSFUL_DISBURSEMENT':
      await markPayoutComplete(eventData.reference, eventData.transactionReference);
      break;
    case 'FAILED_DISBURSEMENT':
      await markPayoutFailed(eventData.reference, eventData.responseMessage);
      // schedule retry or alert ops
      break;
    case 'REVERSED_DISBURSEMENT':
      await markPayoutReversed(eventData.reference);
      break;
    case 'SUCCESSFUL_TRANSACTION': // incoming collection
      await creditUserBalance(eventData.paymentReference, eventData.amountPaid);
      break;
    default:
      // log unknown event types — don't error, Monnify may add new types
      console.warn('Unknown Monnify event:', eventType);
  }

  // Always return 200 to prevent Monnify from retrying
  return res.status(200).json({ message: 'OK' });
}
```

### Common Monnify Failure Modes

| Error Code | Meaning | Action |
|------------|---------|--------|
| `D07` | Insufficient balance in source wallet | Top up wallet, hold payout queue |
| `D19` | Duplicate reference | Already submitted — check status, don't retry |
| `D22` | Invalid account number | Re-verify account before re-submitting |
| `D23` | Invalid bank code | Check your bank code list against CBN's |
| `99` / `999` | Processor timeout | Query status endpoint before retrying |
| `SUCCESS_IN_PROGRESS` (not error) | Accepted, pending interbank settlement | Wait for webhook, don't assume failure |

**Timeout handling — always query before retrying:**

```typescript
async function checkTransferStatus(
  token: string,
  reference: string
): Promise<'SUCCESS' | 'FAILED' | 'SUCCESS_IN_PROGRESS' | 'PENDING'> {
  const res = await fetch(
    `https://api.monnify.com/api/v2/disbursements/single/summary?reference=${reference}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const data = await res.json();
  return data.responseBody?.status ?? 'PENDING';
}
```

### Nigerian Bank Codes (Common)

```typescript
const NGN_BANK_CODES: Record<string, string> = {
  'Access Bank': '044',
  'GTBank': '058',
  'First Bank': '011',
  'Zenith Bank': '057',
  'UBA': '033',
  'Fidelity Bank': '070',
  'Sterling Bank': '232',
  'Wema Bank': '035',
  'Polaris Bank': '076',
  'Keystone Bank': '082',
  'Ecobank': '050',
  'Stanbic IBTC': '221',
  'FCMB': '214',
  'Union Bank': '032',
  'Opay': '999992',
  'PalmPay': '999991',
  'Kuda Bank': '090267',
  'Moniepoint MFB': '090405',
  'Carbon': '090270',
};
```

---

## Paystack

### Authentication

```typescript
// All Paystack calls use the same secret key header — no token exchange
const PAYSTACK_HEADERS = {
  Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
  'Content-Type': 'application/json',
};
```

### Initiating a Transfer

Paystack requires a transfer recipient to be created first, then a transfer is initiated against that recipient.

```typescript
// Step 1: Create recipient (can be cached per user)
async function createTransferRecipient(
  accountNumber: string,
  bankCode: string,
  accountName: string
): Promise<string> {
  const res = await fetch('https://api.paystack.co/transferrecipient', {
    method: 'POST',
    headers: PAYSTACK_HEADERS,
    body: JSON.stringify({
      type: 'nuban',
      name: accountName,
      account_number: accountNumber,
      bank_code: bankCode,
      currency: 'NGN',
    }),
  });
  const data = await res.json();
  if (!data.status) throw new Error(data.message);
  return data.data.recipient_code; // store this against the user
}

// Step 2: Initiate transfer
async function initiatePaystackTransfer(
  recipientCode: string,
  amountKobo: number,    // Paystack amounts are in kobo (₦1 = 100 kobo)
  reference: string,
  reason: string
): Promise<{ transferCode: string; status: string }> {
  const res = await fetch('https://api.paystack.co/transfer', {
    method: 'POST',
    headers: PAYSTACK_HEADERS,
    body: JSON.stringify({
      source: 'balance',
      amount: amountKobo,
      reference,
      recipient: recipientCode,
      reason,
    }),
  });
  const data = await res.json();
  if (!data.status) throw new Error(data.message);
  return { transferCode: data.data.transfer_code, status: data.data.status };
}
```

### Paystack Webhook Events

```typescript
import * as crypto from 'crypto';

function verifyPaystackWebhook(rawBody: string, signature: string): boolean {
  const hash = crypto
    .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!)
    .update(rawBody)
    .digest('hex');
  return hash === signature; // from x-paystack-signature header
}

// Key events to handle:
// transfer.success   — transfer completed
// transfer.failed    — transfer failed (check data.reason)
// transfer.reversed  — bank returned funds
// charge.success     — incoming payment (collections)
```

---

## Flutterwave

### Transfer Initiation

```typescript
async function flutterwaveTransfer(
  accountNumber: string,
  bankCode: string,
  accountName: string,
  amountNGN: number,
  reference: string,
  narration: string
): Promise<{ id: number; status: string }> {
  const res = await fetch('https://api.flutterwave.com/v3/transfers', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      account_bank: bankCode,
      account_number: accountNumber,
      amount: amountNGN,
      narration,
      currency: 'NGN',
      reference,
      callback_url: process.env.FLW_WEBHOOK_URL,
      debit_currency: 'NGN',
    }),
  });
  const data = await res.json();
  if (data.status !== 'success') throw new Error(data.message);
  return { id: data.data.id, status: data.data.status };
}
```

### Flutterwave Webhook Verification

```typescript
function verifyFlutterwaveWebhook(
  rawBody: string,
  signature: string   // verif-hash header
): boolean {
  return signature === process.env.FLW_WEBHOOK_SECRET_HASH;
  // Flutterwave uses a static hash you set in dashboard, not HMAC
}
```

---

## OPay

OPay targets wallet-to-wallet transfers and is dominant for last-mile mobile payments. No sandbox — requires a live merchant account.

### Transfer to OPay Wallet

```typescript
async function opayTransfer(
  phoneNumber: string,    // recipient's phone registered on OPay
  amountNGN: number,
  reference: string,
  remark: string
): Promise<{ orderNo: string; status: string }> {
  const timestamp = Date.now().toString();
  const body = {
    amount: amountNGN * 100,  // OPay amounts in kobo
    currency: 'NGN',
    country: 'NG',
    reference,
    receiver: { phoneNumber, name: '' },
    remark,
  };

  // OPay uses HMAC-SHA256 with timestamp
  const signature = crypto
    .createHmac('sha256', process.env.OPAY_PRIVATE_KEY!)
    .update(JSON.stringify(body) + timestamp)
    .digest('hex');

  const res = await fetch('https://cashierapi.opayweb.com/api/v3/transfer/toWallet', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPAY_PUBLIC_KEY}`,
      MerchantId: process.env.OPAY_MERCHANT_ID!,
      Timestamp: timestamp,
      Signature: signature,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (data.code !== '00000') throw new Error(`OPay error: ${data.message}`);
  return { orderNo: data.data.orderNo, status: data.data.status };
}
```

**OPay to bank account** uses a different endpoint (`/transfer/toBank`) with the same auth pattern, plus `bankAccountNo` and `bankCode` fields.

---

## Fees Reference (June 2026 — verify before production)

| Provider | Transfer Fee | Cap | Notes |
|----------|-------------|-----|-------|
| Monnify | 1% | ₦2,000 | Charged to source wallet |
| Paystack | ₦10 flat (< ₦5k) / ₦25 flat (> ₦5k) | ₦1,000 | Per transfer |
| Flutterwave | 0.25% + ₦25 (domestic NGN) | ₦2,500 | |
| OPay → OPay | Free | — | Wallet-to-wallet only |
| OPay → Bank | ₦10–₦50 depending on amount | — | |

---

## Common Failure Scenarios & Fixes

### Payout stuck in `SUCCESS_IN_PROGRESS` (Monnify)

This is normal for interbank. The webhook arrives within 2–24 hours. Do not re-submit.
Set a job to query status after 4h; alert ops if still pending after 24h.

### Webhook not received

1. Check provider dashboard for delivery log — was it sent?
2. If sent but not received: check firewall/security group rules on your webhook endpoint
3. Manually trigger status check and update your DB from the API response
4. Monnify retries webhooks 3× at 15-minute intervals. After that, you must poll.

### Duplicate payouts

This happens when you retry without checking idempotency. Always:
1. Store the reference before calling the API
2. Check reference exists in your DB before generating a new one
3. On API timeout, query status by reference before retrying

### Account name mismatch

Verify before every payout. Reject payouts where the verified name doesn't fuzzy-match (>70% similarity) the name on record. Log the mismatch and flag for manual review.

```typescript
import { distance } from 'fastest-levenshtein';

function nameSimilarity(a: string, b: string): number {
  const normalize = (s: string) => s.toUpperCase().replace(/\s+/g, ' ').trim();
  const na = normalize(a);
  const nb = normalize(b);
  const maxLen = Math.max(na.length, nb.length);
  return (maxLen - distance(na, nb)) / maxLen;
}

if (nameSimilarity(verifiedName, expectedName) < 0.7) {
  throw new Error(`Name mismatch: got "${verifiedName}", expected "${expectedName}"`);
}
```
