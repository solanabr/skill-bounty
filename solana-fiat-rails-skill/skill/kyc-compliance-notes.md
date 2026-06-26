# KYC & Compliance Notes

> **IMPORTANT DISCLAIMER:** This file contains operational guidance only — notes on how payment providers and regulators behave in practice, what limits trigger extra scrutiny, and what your integration should surface to users. This is not legal advice. Requirements change. Hire local counsel before making compliance decisions for your product. Nothing here constitutes advice on how to circumvent AML/KYC rules.

---

## What an Agent Should Do With This File

When a user asks about compliance or KYC, your job is to:

1. Surface the relevant limits and triggers below
2. Flag that this is operational guidance, not legal advice
3. Recommend the user consult a licensed compliance advisor or legal counsel in the relevant jurisdiction
4. Help them implement the *technical* checks (amount limits, tier checks, data collection) — not make compliance determinations for them

---

## Nigeria

### Regulatory Framework

| Body | Role |
|------|------|
| CBN (Central Bank of Nigeria) | Primary regulator for payment systems, FX, and money transfer |
| EFCC (Economic & Financial Crimes Commission) | AML/CFT enforcement |
| NFIU (Nigerian Financial Intelligence Unit) | STR/SAR reporting |
| CAC (Corporate Affairs Commission) | Business registration |

### Tier-Based KYC (CBN Know-Your-Customer Framework)

Nigerian fintechs operate under a tiered KYC model. Most payment providers enforce these limits:

| Tier | Verification Required | Single Tx Limit | Daily Limit | Balance Limit |
|------|----------------------|-----------------|-------------|---------------|
| Tier 1 (Basic) | Phone number only | ₦50,000 | ₦200,000 | ₦300,000 |
| Tier 2 (Mid) | BVN + basic ID | ₦200,000 | ₦500,000 | ₦500,000 |
| Tier 3 (Full) | BVN + ID + address + selfie | ₦1,000,000+ | ₦5,000,000+ | No cap (bank-grade) |

**BVN (Bank Verification Number):** The Nigerian biometric identity layer for financial transactions. Every adult with a Nigerian bank account has one. Collecting and verifying BVN is typically required for Tier 2+. Never store raw BVN — store only the verification result and a masked reference.

### What to Flag in Your Integration

- **Transfers ≥ ₦5M per day from a single user:** CBN requires financial institutions to file a Currency Transaction Report (CTR). Your provider likely handles this, but your platform must be able to produce supporting data on request.
- **Structuring patterns:** Multiple transactions just under a reporting threshold (e.g., ₦4.9M × 3 in a day) is a red flag for structuring. Implement cumulative daily volume checks, not just per-transaction checks.
- **Politically Exposed Persons (PEPs):** Enhanced Due Diligence required. Providers will flag these; your onboarding flow should ask.
- **New account + large immediate payout:** High fraud signal. Consider a holding period for first-time payouts.
- **International transfers:** NGN to foreign account or foreign currency conversion involves CBN FX regulations. Stablecoin ↔ NGN conversions sit in a regulatory grey area — get explicit legal guidance here.

### Monnify / Paystack Compliance Behavior

- Both providers enforce their own AML checks before processing disbursements
- Large bulk transfers may trigger a temporary hold for manual review on the provider side
- Providers will request supporting documents (invoices, contracts) for high-value transfers
- Your webhook may be delayed if a transfer is under provider review — this is normal; do not re-submit

### Technical Compliance Checks to Implement

```typescript
const NGN_DAILY_SOFT_LIMIT  = 4_900_000;  // flag for review before this threshold
const NGN_DAILY_HARD_LIMIT  = 5_000_000;  // block and require manual approval above this
const NGN_SINGLE_TX_MAX     = 1_000_000;  // per single transfer, Tier 3 minimum

async function checkNGNComplianceLimits(
  userId: string,
  amountNGN: number
): Promise<{ allowed: boolean; requiresReview: boolean; reason?: string }> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dailyTotal = await db.payouts.sum('amountFiat', {
    where: {
      userId,
      fiatCurrency: 'NGN',
      state: ['PAYOUT_INITIATED', 'PAYOUT_ACCEPTED', 'PAYOUT_SETTLED'],
      createdAt: { [Op.gte]: today },
    },
  }) ?? 0;

  if (dailyTotal + amountNGN > NGN_DAILY_HARD_LIMIT) {
    return { allowed: false, requiresReview: true, reason: 'Daily NGN limit exceeded' };
  }

  if (dailyTotal + amountNGN > NGN_DAILY_SOFT_LIMIT) {
    return { allowed: true, requiresReview: true, reason: 'Approaching daily reporting threshold' };
  }

  return { allowed: true, requiresReview: false };
}
```

---

## Brazil

### Regulatory Framework

| Body | Role |
|------|------|
| BCB (Banco Central do Brasil) | Central bank; regulates PIX, payment institutions |
| CVM (Comissão de Valores Mobiliários) | Securities regulator (crypto may fall here) |
| COAF (Conselho de Controle de Atividades Financeiras) | FINTRAC equivalent; STR reporting |
| Receita Federal | Tax authority; crypto reporting requirements |

### PIX-Specific Rules

- **PIX Noturno (Nighttime PIX):** Between 8pm–6am, residential accounts have a default limit of R$1,000 per transaction. This is a BCB rule, not a PSP rule. It can be changed by the account holder with their bank.
- **Instant Payments Report:** Businesses processing PIX must be able to report all transactions to BCB on request. Your PSP handles the BCB reporting side; you must keep your own records.

### Crypto/Stablecoin in Brazil

Brazil is more progressive than Nigeria on crypto regulation. The BCB and CVM have frameworks, but stablecoin ↔ BRL conversion businesses must typically be registered as a "Instituição de Pagamento" (IP) or partner with one. Operating as a pure software layer on top of a licensed IP (your PSP) is the common approach.

Receita Federal requires Brazilians to declare crypto holdings above R$5,000 and report crypto income. If your platform helps users receive BRL as proceeds from on-chain assets, they have a tax reporting obligation. Surface this to them — do not make the determination for them.

### KYC Tiers in Brazilian PSPs

| Level | Verification | Typical Limit |
|-------|-------------|---------------|
| CPF only | CPF number submitted (not verified) | R$5,000/month |
| CPF verified | CPF + Receita Federal validation | R$20,000/month |
| Full KYC | CPF + ID + selfie + address | Higher or unlimited |
| CNPJ (business) | CNPJ + QSA + beneficial owner | Business-grade |

**CPF:** Brazil's individual taxpayer registry number. Required for any financial product. Validate format (11 digits, specific check digit algorithm) and verify against Receita Federal before onboarding.

```typescript
function isValidCPF(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;

  const calcDigit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += parseInt(digits[i]) * (len + 1 - i);
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };

  return (
    calcDigit(9) === parseInt(digits[9]) &&
    calcDigit(10) === parseInt(digits[10])
  );
}
```

### Technical Compliance Checks — Brazil

```typescript
const BRL_DAILY_SOFT_LIMIT  = 45_000;   // flag before Receita Federal threshold
const BRL_DAILY_HARD_LIMIT  = 50_000;   // block and require manual approval

async function checkBRLComplianceLimits(
  userId: string,
  amountBRL: number
): Promise<{ allowed: boolean; requiresReview: boolean; reason?: string }> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dailyTotal = await db.payouts.sum('amountFiat', {
    where: {
      userId,
      fiatCurrency: 'BRL',
      state: ['PAYOUT_INITIATED', 'PAYOUT_ACCEPTED', 'PAYOUT_SETTLED'],
      createdAt: { [Op.gte]: today },
    },
  }) ?? 0;

  if (dailyTotal + amountBRL > BRL_DAILY_HARD_LIMIT) {
    return { allowed: false, requiresReview: true, reason: 'Daily BRL limit exceeded' };
  }
  if (dailyTotal + amountBRL > BRL_DAILY_SOFT_LIMIT) {
    return { allowed: true, requiresReview: true, reason: 'Approaching daily reporting threshold' };
  }
  return { allowed: true, requiresReview: false };
}
```

---

## Cross-Border (Both Markets)

### USDC/USDG ↔ Fiat Classification

This sits at the intersection of crypto regulation and money transfer regulation. The specific classification — money transfer, payment institution, VASP (Virtual Asset Service Provider) — varies by country and changes fast. Key principles that apply regardless:

1. **Know your customer.** Even if you're not formally classified as a VASP today, basic KYC protects you from being a vector for illicit transfers.
2. **Keep records.** Every on-chain tx that triggers a fiat payout should be logged with the corresponding wallet address, amount, timestamp, and receiving bank/account details. Minimum 5 years.
3. **Travel Rule awareness.** For transfers above $3,000 USD equivalent, the FATF Travel Rule requires originator and beneficiary information to travel with the transfer. Implementation varies by jurisdiction; consult your compliance advisor.
4. **Sanctions screening.** Before any payout, screen the recipient (name, account) against OFAC, UN, and relevant local sanctions lists. SDN list (OFAC) has a free API.

```typescript
// Minimal sanctions check placeholder — replace with proper provider (Chainalysis, TRM, Elliptic)
async function screenSanctions(name: string, walletAddress?: string): Promise<boolean> {
  // In production: call Chainalysis KYT or TRM Labs API
  // For wallet screening: check if the Solana address is flagged
  // For name screening: check against OFAC SDN list
  throw new Error('Sanctions screening not implemented — plug in Chainalysis/TRM before production');
}
```

---

## What to Surface to Users

Add these disclosures to your UI — not buried in ToS, but in the payout flow:

- **Nigeria:** "Transfers above ₦5,000,000/day may require additional verification and CBN reporting."
- **Brazil:** "Transfers above R$5,000 may be subject to Receita Federal reporting obligations. Consult your accountant."
- **Both:** "By using this service, you confirm that funds are from legitimate sources and you are the beneficial owner of the receiving account."
- **Stablecoins specifically:** "Converting digital assets to fiat may have tax implications in your jurisdiction. We do not provide tax advice."

---

## When to Escalate to MANUAL_REVIEW

Your code should auto-escalate a payout to `MANUAL_REVIEW` state (see reconciliation-patterns.md) and alert your ops team when:

- Recipient name does not match verified account name
- Daily volume exceeds soft limit thresholds above
- First payout from new user > $500 USD equivalent
- Sanctions screening returns a hit (even a potential match)
- Payout destination is a mobile money account for transfers > ₦500,000 (Nigeria) — higher fraud risk
- Same bank account receives from > 5 different user accounts in 24 hours
