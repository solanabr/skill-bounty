# Payments — Lemon Squeezy

Lemon Squeezy is the default for Solana SaaS products: no LLC required for most countries, handles global VAT/sales tax, instant payouts, and a clean API.

## Installation

```bash
npm install @lemonsqueezy/lemonsqueezy.js
```

## Setup

### 1. Account Setup

- Create account at https://app.lemonsqueezy.com
- Store Settings → API → create API key
- Store Settings → Webhooks → add endpoint: `https://yourdomain.com/api/webhooks/lemonsqueezy`
  - Events to subscribe: `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_payment_success`, `subscription_payment_failed`, `order_created`
- Copy the **signing secret** from the webhook page

### 2. Create Products / Variants

In the LS dashboard:
- Products → New Product
- Add variants for each plan (Free/Pro/Enterprise)
- Note the **variant ID** for each plan — you'll use these in checkout links

### 3. Client Setup

```ts
// lib/lemonsqueezy.ts
import { lemonSqueezySetup } from '@lemonsqueezy/lemonsqueezy.js';

lemonSqueezySetup({ apiKey: process.env.LEMONSQUEEZY_API_KEY! });
```

### 4. Environment Variables

```bash
LEMONSQUEEZY_API_KEY=          # from Store Settings → API
LEMONSQUEEZY_WEBHOOK_SECRET=   # from webhook configuration
NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID=   # your store ID (numeric)
NEXT_PUBLIC_LS_PRO_VARIANT_ID=       # Pro plan variant ID
NEXT_PUBLIC_LS_ENTERPRISE_VARIANT_ID= # Enterprise plan variant ID
```

## Checkout Links

### Generate Checkout URL

```ts
// lib/checkout.ts
import { createCheckout } from '@lemonsqueezy/lemonsqueezy.js';
import './lemonsqueezy'; // initialize SDK

export async function createSubscriptionCheckout({
  variantId,
  userId,
  userEmail,
  redirectUrl,
}: {
  variantId: number;
  userId: string;
  userEmail: string;
  redirectUrl: string;
}) {
  const storeId = process.env.NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID!;

  const { data, error } = await createCheckout(storeId, variantId, {
    checkoutOptions: {
      embed: false,
      media: true,
      logo: true,
    },
    checkoutData: {
      email: userEmail,
      custom: { user_id: userId }, // passed back in webhook
    },
    productOptions: {
      redirectUrl,
      receiptButtonText: 'Go to Dashboard',
      receiptThankYouNote: 'Welcome to Pro!',
    },
  });

  if (error) throw new Error(error.message);
  return data!.data.attributes.url;
}
```

```ts
// app/api/checkout/route.ts
import { getAuthUser } from '@/lib/privy';
import { createSubscriptionCheckout } from '@/lib/checkout';

export async function POST(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { variantId } = await req.json();
  const email = user.email?.address ?? '';

  const url = await createSubscriptionCheckout({
    variantId,
    userId: user.id,
    userEmail: email,
    redirectUrl: `${process.env.NEXT_PUBLIC_URL}/dashboard?upgraded=1`,
  });

  return Response.json({ url });
}
```

### Client: Redirect to Checkout

```tsx
'use client';
async function handleUpgrade(variantId: number) {
  const token = await getAccessToken(); // from usePrivy()
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ variantId }),
  });
  const { url } = await res.json();
  window.location.href = url;
}
```

## Webhook Handler

```ts
// app/api/webhooks/lemonsqueezy/route.ts
import { createHmac, timingSafeEqual } from 'crypto';
import { redis } from '@/lib/redis';

export const runtime = 'nodejs'; // needs crypto, not edge

function verifySignature(rawBody: string, signature: string): boolean {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET!;
  const hmac = createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(hmac, 'hex'), Buffer.from(signature, 'hex'));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-signature') ?? '';

  if (!verifySignature(rawBody, signature)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const event: string = payload.meta.event_name;
  const data = payload.data.attributes;
  const userId: string | undefined = payload.meta.custom_data?.user_id;

  switch (event) {
    case 'subscription_created':
    case 'subscription_updated': {
      const plan = variantIdToPlan(data.variant_id);
      if (userId && plan) {
        await redis.set(`user:${userId}:plan`, plan);
        await redis.set(`user:${userId}:subscription_id`, data.id);
        await redis.set(`user:${userId}:subscription_status`, data.status);
      }
      break;
    }

    case 'subscription_cancelled':
    case 'subscription_expired': {
      if (userId) {
        await redis.set(`user:${userId}:plan`, 'free');
        await redis.set(`user:${userId}:subscription_status`, 'cancelled');
      }
      break;
    }

    case 'subscription_payment_failed': {
      if (userId) {
        // Send dunning email, set grace period
        await redis.set(`user:${userId}:payment_failed`, 'true');
      }
      break;
    }

    case 'order_created': {
      // Handle one-time purchase
      const lsCustomerId = data.customer_id;
      if (userId) {
        await redis.set(`user:${userId}:ls_customer_id`, lsCustomerId);
      }
      break;
    }
  }

  return new Response('OK', { status: 200 });
}

const VARIANT_TO_PLAN: Record<string, string> = {
  [process.env.NEXT_PUBLIC_LS_PRO_VARIANT_ID ?? '']: 'pro',
  [process.env.NEXT_PUBLIC_LS_ENTERPRISE_VARIANT_ID ?? '']: 'enterprise',
};

function variantIdToPlan(variantId: number): string | null {
  return VARIANT_TO_PLAN[String(variantId)] ?? null;
}
```

## Customer Portal (Manage Subscription)

```ts
// app/api/billing-portal/route.ts
import { getCustomerPortalUrl } from '@lemonsqueezy/lemonsqueezy.js';
import { getAuthUser } from '@/lib/privy';
import { redis } from '@/lib/redis';

export async function GET(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const subscriptionId = await redis.get<string>(`user:${user.id}:subscription_id`);
  if (!subscriptionId) return Response.json({ error: 'No subscription' }, { status: 404 });

  const { data, error } = await getCustomerPortalUrl(subscriptionId);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ url: data!.data.attributes.url });
}
```

## Plan Enforcement Pattern

```ts
// lib/plans.ts
import { redis } from './redis';

export type Plan = 'free' | 'pro' | 'enterprise';

export const PLAN_LIMITS: Record<Plan, { requests: number; features: string[] }> = {
  free: { requests: 100, features: ['basic'] },
  pro: { requests: 10_000, features: ['basic', 'advanced', 'api'] },
  enterprise: { requests: Infinity, features: ['basic', 'advanced', 'api', 'custom'] },
};

export async function getUserPlan(userId: string): Promise<Plan> {
  return (await redis.get<Plan>(`user:${userId}:plan`)) ?? 'free';
}

export async function requirePlan(userId: string, required: Plan): Promise<void> {
  const plan = await getUserPlan(userId);
  const ranks: Plan[] = ['free', 'pro', 'enterprise'];
  if (ranks.indexOf(plan) < ranks.indexOf(required)) {
    throw new Error(`Plan upgrade required: ${required}`);
  }
}
```

## Testing Webhooks Locally

```bash
# Install Lemon Squeezy CLI or use ngrok
ngrok http 3000

# Then update webhook URL in LS dashboard to:
# https://<ngrok-id>.ngrok.io/api/webhooks/lemonsqueezy
```

Use test mode in LS dashboard — all payments are simulated.

## Common Issues

| Issue | Fix |
|-------|-----|
| Webhook signature invalid | Ensure you're reading raw body (`req.text()`) before parsing JSON |
| `custom_data` not in webhook | Pass `custom: { user_id }` in `checkoutData` when creating checkout |
| Customer portal link expired | Portal links are single-use; generate fresh on each click |
| Subscription status not updating | Confirm webhook events are subscribed in LS dashboard |
| VAT not collected | Enable "Taxes" in LS Store Settings |
