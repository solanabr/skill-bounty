# Brazil — PIX Integration

PIX is Brazil's instant payment system operated by the Banco Central do Brasil (BCB). Available 24/7, settles in seconds, and is the dominant payment method for transfers under R$1M. For Solana builders, PIX is the primary bridge between USDC on-chain and BRL in Brazil.

---

## PIX Concepts Every Builder Must Know

| Term | Meaning |
|------|---------|
| Chave PIX | Payment key — the identifier for a PIX account. Types: CPF, CNPJ, phone, email, or random (aleatória) |
| QR Code Estático | Static QR — fixed amount or open-amount, reusable. Use for fixed subscriptions only |
| QR Code Dinâmico | Dynamic QR — one-time, amount set at generation time, preferred for checkout |
| EMV | The QR code format standard (same spec as other global QR payment systems) |
| Cobrança | A PIX charge/request for payment (the payload behind a dynamic QR) |
| txid | Transaction ID you assign to a cobrança — your idempotency key |
| e2eId | End-to-end ID assigned by BCB for each settled PIX — use this for reconciliation |
| PSP | Payment Service Provider — your intermediary for PIX API access (required; you can't connect to BCB directly) |

---

## PSP Selection

You cannot access PIX directly — you must go through a licensed PSP. Key options:

| PSP | Best For | Sandbox | Notes |
|-----|----------|---------|-------|
| Gerencianet / Efí Bank | Startups, documentation quality | Free, instant | Best API docs in Portuguese and English |
| Pagar.me (Stone) | Scale, checkout integrations | Available | Strong support; higher minimum volume |
| Asaas | SMBs, flat-rate pricing | Available | Good for lower volume |
| Inter Bank | Banking integration, CNPJ accounts | Available | Better for established businesses |
| Bradesco / Itaú APIs | Enterprise | Requires relationship | For companies with existing bank relationships |

**Recommendation for new projects:** Start with Gerencianet/Efí. Their sandbox is free, their `/cob` endpoint is the most documented PIX charge API in the ecosystem.

---

## Authentication — Gerencianet/Efí (mTLS + OAuth2)

PIX PSPs require mutual TLS (mTLS) — both client and server present certificates. This is different from most APIs and trips up many builders.

```typescript
import * as fs from 'fs';
import * as https from 'https';
import axios from 'axios'; // or use native fetch with custom agent

// You get these from Gerencianet dashboard → My Account → Certificates
const cert = fs.readFileSync('./certs/gerencianet-cert.pem');
const key  = fs.readFileSync('./certs/gerencianet-key.pem');

const httpsAgent = new https.Agent({ cert, key });

async function getGerencianetToken(): Promise<string> {
  const credentials = Buffer.from(
    `${process.env.GN_CLIENT_ID}:${process.env.GN_CLIENT_SECRET}`
  ).toString('base64');

  const res = await axios.post(
    'https://pix.api.efipay.com.br/oauth/token',
    { grant_type: 'client_credentials' },
    {
      httpsAgent,
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data.access_token; // cache this; expires in 3600s
}
```

Sandbox base URL: `https://pix-h.api.efipay.com.br`  
Production base URL: `https://pix.api.efipay.com.br`

---

## Creating a Dynamic QR (Cobrança)

Dynamic QR codes are the correct pattern for checkout flows — amount is set at generation time and the code is single-use.

```typescript
interface PixChargePayload {
  txid: string;          // your idempotency key — alphanumeric, 26–35 chars
  calendario: {
    expiracao: number;   // seconds until QR expires (e.g., 3600 = 1 hour)
  };
  devedor?: {            // optional — payer info for reconciliation
    cpf?: string;
    cnpj?: string;
    nome: string;
  };
  valor: {
    original: string;    // BRL amount as string with 2 decimal places: "150.00"
  };
  chave: string;         // your PIX key (the receiving account's chave)
  infoAdicionais?: Array<{ nome: string; valor: string }>;  // metadata
  solicitacaoPagador?: string;  // message shown to payer
}

async function createPixCharge(
  token: string,
  httpsAgent: https.Agent,
  payload: PixChargePayload
): Promise<{
  txid: string;
  pixCopiaECola: string;   // the raw PIX string for copy-paste payment
  qrCodeBase64?: string;   // you must call /qrcode endpoint separately
  location: string;        // URL for retrieving QR image
  status: 'ATIVA' | 'CONCLUIDA' | 'REMOVIDA_PELO_USUARIO_RECEBEDOR' | 'REMOVIDA_PELO_PSP';
}> {
  const res = await axios.put(
    `https://pix.api.efipay.com.br/v2/cob/${payload.txid}`,
    payload,
    {
      httpsAgent,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return res.data;
}

// Fetch the actual QR code image (base64 PNG)
async function getPixQrCode(
  token: string,
  httpsAgent: https.Agent,
  location: string
): Promise<{ imagemQrcode: string; qrcode: string }> {
  // location is a URL like https://pix.gerencianet.com.br/qr/v2/...
  // Extract the ID from location and call the qrcode endpoint
  const locationId = location.split('/').pop();
  const res = await axios.get(
    `https://pix.api.efipay.com.br/v2/loc/${locationId}/qrcode`,
    {
      httpsAgent,
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return res.data;
  // imagemQrcode: base64-encoded PNG — render directly in frontend
  // qrcode: raw EMV string — for "copy PIX code" button
}
```

### Rendering the QR in Frontend

```typescript
// React component
function PixQrDisplay({ imagemQrcode, qrcode }: { imagemQrcode: string; qrcode: string }) {
  return (
    <div>
      <img src={`data:image/png;base64,${imagemQrcode}`} alt="PIX QR Code" />
      <button onClick={() => navigator.clipboard.writeText(qrcode)}>
        Copiar código PIX
      </button>
    </div>
  );
}
```

---

## Key-Based Transfer (Sending BRL to a Recipient)

For outbound payouts (USDC proceeds → BRL via PIX), you initiate a transfer to the recipient's chave.

```typescript
interface PixOutboundTransfer {
  valor: string;         // BRL amount: "250.00"
  chave: string;         // recipient's PIX key (CPF, email, phone, or aleatória)
  descricao?: string;    // appears in recipient's transaction history
  txid?: string;         // your reference for reconciliation
}

// This is PSP-specific — example for Gerencianet's Pix out endpoint
async function sendPixTransfer(
  token: string,
  httpsAgent: https.Agent,
  transfer: PixOutboundTransfer
): Promise<{ e2eId: string; status: string }> {
  const res = await axios.post(
    'https://pix.api.efipay.com.br/v2/gn/pix',
    transfer,
    {
      httpsAgent,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  // e2eId is the BCB-assigned end-to-end ID — store this for reconciliation
  return { e2eId: res.data.e2eId, status: res.data.status };
}
```

**Important:** The e2eId format is `E{8-digit-ispb}{yyyyMMdd}{HHmmss}{11-char-random}`. It is the canonical reference for any BCB dispute or proof of payment. Always store it.

---

## Webhook Handling

Gerencianet delivers webhooks as POST requests to your registered URL. There is no HMAC signature — instead, they use **mTLS for the webhook delivery itself**: your server must present the same certificate pair to accept the incoming webhook.

```typescript
// Webhook payload shape for a received PIX
interface PixWebhookEvent {
  pix: Array<{
    endToEndId: string;        // e2eId — match this to your cobrança txid
    txid: string;              // your txid if you created a cobrança
    chave: string;             // your PIX key that received the payment
    valor: string;             // BRL amount received
    horario: string;           // ISO 8601 timestamp of settlement
    infoPagador?: string;      // optional payer message
    pagador?: {
      cpf?: string;
      cnpj?: string;
      nome: string;
    };
    componentesValor?: {
      original: { valor: string };
    };
  }>;
}

async function handlePixWebhook(req: Request, res: Response) {
  // With Gerencianet, mTLS at the nginx/reverse proxy level replaces signature verification
  // Validate that the request arrived on your mTLS-protected endpoint, then process

  const event = req.body as PixWebhookEvent;

  for (const pix of event.pix) {
    // Idempotency check
    const exists = await db.pixEvents.findOne({ where: { endToEndId: pix.endToEndId } });
    if (exists) continue;

    await db.pixEvents.create({
      endToEndId: pix.endToEndId,
      txid: pix.txid,
      valorBRL: pix.valor,
      settledAt: pix.horario,
      rawPayload: JSON.stringify(pix),
    });

    if (pix.txid) {
      // Match to a pending cobrança
      await markChargeSettled(pix.txid, pix.endToEndId, pix.valor);
    } else {
      // Unsolicited PIX (no cobrança) — treat as unmatched deposit, flag for review
      await flagUnmatchedDeposit(pix);
    }
  }

  return res.status(200).json({ ok: true });
}
```

### Webhook Registration

```typescript
async function registerPixWebhook(
  token: string,
  httpsAgent: https.Agent,
  chave: string,
  webhookUrl: string
): Promise<void> {
  await axios.put(
    `https://pix.api.efipay.com.br/v2/webhook/${chave}`,
    { webhookUrl },
    {
      httpsAgent,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );
}
```

---

## Querying Received PIX (Polling Fallback)

If webhook delivery fails, poll the received PIX endpoint.

```typescript
async function listReceivedPix(
  token: string,
  httpsAgent: https.Agent,
  inicio: string,   // ISO 8601: '2026-01-01T00:00:00Z'
  fim: string,      // ISO 8601
  txid?: string
): Promise<PixWebhookEvent['pix']> {
  const params = new URLSearchParams({ inicio, fim });
  if (txid) params.set('txid', txid);

  const res = await axios.get(
    `https://pix.api.efipay.com.br/v2/pix?${params}`,
    {
      httpsAgent,
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  return res.data.pix;
}
```

---

## Common PIX Failure Modes

| Scenario | Cause | Fix |
|----------|-------|-----|
| QR code expired | `expiracao` seconds passed | Generate a new cobrança with a new txid |
| Payment received but no webhook | Webhook delivery failed (network, cert mismatch) | Poll `/v2/pix` with the txid to confirm |
| `403` on webhook call | Server cert not configured for mTLS on webhook endpoint | Configure nginx to require client cert for webhook route |
| Pix sent but e2eId not returned | PSP timeout | Query the transaction by reference before retrying |
| Invalid chave | Recipient hasn't registered that key type | Validate chave exists before initiating outbound transfer |
| Pix received but wrong amount | Payer sent a different amount | Compare `valor` received vs `valor.original` in cobrança; handle partial payments explicitly |

---

## PIX Limits & Timing

- **Residential accounts:** Default limit R$1,000/transaction between 8pm–6am (Pix Noturno). During daytime, limit is set by the account holder with their bank.
- **Business accounts (CNPJ):** No standard limit — set by PSP/bank.
- **Settlement:** Typically within 10 seconds, 24/7. No T+1 delays.
- **Refund:** Use `/v2/pix/{e2eId}/devolucao/{devolucaoId}` for refunds. Refunds settle instantly too.

---

## FX Consideration

PIX settles in BRL. If your on-chain asset is USDC:

1. Lock the USDC/BRL rate at checkout time
2. Generate the PIX cobrança for the BRL equivalent
3. On PIX settlement webhook: confirm BRL received ≥ expected (account for provider fees)
4. Release USDC transfer on-chain only after PIX confirmed

Never pre-release on-chain assets before PIX confirmation — PIX is instant but webhooks can be delayed by minutes if your endpoint has latency.
