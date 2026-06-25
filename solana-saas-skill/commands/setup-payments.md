# Command: /setup-payments

Scaffold Lemon Squeezy subscriptions into an existing Next.js 15 project that already has Privy auth.

## Prerequisites

- Privy auth set up (`/setup-auth` complete)
- Upstash Redis configured (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` in env)

## Steps

### 1. Install packages

```bash
npm install @lemonsqueezy/lemonsqueezy.js
```

### 2. Lemon Squeezy setup

1. Create account at https://app.lemonsqueezy.com
2. Store → Settings → API → create API key
3. Products → New Product → add variants (Free/Pro/Enterprise)
4. Note the **variant IDs** for each paid plan
5. Store → Settings → Webhooks → Add Endpoint:
   - URL: `https://yourdomain.com/api/webhooks/lemonsqueezy`
   - Events: `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_payment_success`, `subscription_payment_failed`
   - Copy the signing secret

### 3. Add environment variables

```bash
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_WEBHOOK_SECRET=
NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID=
NEXT_PUBLIC_LS_PRO_VARIANT_ID=
NEXT_PUBLIC_LS_ENTERPRISE_VARIANT_ID=
```

### 4. Create LS client

Create `lib/lemonsqueezy.ts`:

```ts
import { lemonSqueezySetup } from '@lemonsqueezy/lemonsqueezy.js';

lemonSqueezySetup({ apiKey: process.env.LEMONSQUEEZY_API_KEY! });
```

### 5. Create plan utilities

Create `lib/plans.ts`:

```ts
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export type Plan = 'free' | 'pro' | 'enterprise';

export async function getUserPlan(userId: string): Promise<Plan> {
  return (await redis.get<Plan>(`user:${userId}:plan`)) ?? 'free';
}

export async function setUserPlan(userId: string, plan: Plan) {
  await redis.set(`user:${userId}:plan`, plan);
}
```

### 6. Create checkout API route

Create `app/api/checkout/route.ts`:

```ts
import { createCheckout, lemonSqueezySetup } from '@lemonsqueezy/lemonsqueezy.js';
import { getAuthUser } from '@/lib/privy';

lemonSqueezySetup({ apiKey: process.env.LEMONSQUEEZY_API_KEY! });

export async function POST(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { variantId } = await req.json();
  const email = user.email?.address ?? '';

  const { data, error } = await createCheckout(
    process.env.NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID!,
    variantId,
    {
      checkoutData: {
        email,
        custom: { user_id: user.id },
      },
      productOptions: {
        redirectUrl: `${process.env.NEXT_PUBLIC_URL}/dashboard?upgraded=1`,
        receiptButtonText: 'Go to Dashboard',
      },
    },
  );

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ url: data!.data.attributes.url });
}
```

### 7. Create webhook handler

Create `app/api/webhooks/lemonsqueezy/route.ts`:

```ts
import { createHmac, timingSafeEqual } from 'crypto';
import { Redis } from '@upstash/redis';
import { setUserPlan } from '@/lib/plans';

export const runtime = 'nodejs';

const redis = Redis.fromEnv();

const VARIANT_PLAN_MAP: Record<string, string> = {
  [process.env.NEXT_PUBLIC_LS_PRO_VARIANT_ID ?? '']: 'pro',
  [process.env.NEXT_PUBLIC_LS_ENTERPRISE_VARIANT_ID ?? '']: 'enterprise',
};

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-signature') ?? '';
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET!;

  const hmac = createHmac('sha256', secret).update(rawBody).digest('hex');
  const valid = timingSafeEqual(Buffer.from(hmac, 'hex'), Buffer.from(signature, 'hex'));
  if (!valid) return new Response('Unauthorized', { status: 401 });

  const payload = JSON.parse(rawBody);
  const event: string = payload.meta.event_name;
  const userId: string | undefined = payload.meta.custom_data?.user_id;
  const data = payload.data.attributes;

  if (userId) {
    switch (event) {
      case 'subscription_created':
      case 'subscription_updated': {
        const plan = VARIANT_PLAN_MAP[String(data.variant_id)] ?? null;
        if (plan) {
          await setUserPlan(userId, plan as any);
          await redis.set(`user:${userId}:subscription_id`, String(data.id));
          await redis.set(`user:${userId}:subscription_status`, data.status);
        }
        break;
      }
      case 'subscription_cancelled':
      case 'subscription_expired':
        await setUserPlan(userId, 'free');
        await redis.set(`user:${userId}:subscription_status`, 'cancelled');
        break;
    }
  }

  return new Response('OK');
}
```

### 8. Add upgrade button to UI

```tsx
'use client';
import { usePrivy } from '@privy-io/react-auth';

export function UpgradeButton({ variantId }: { variantId: number }) {
  const { getAccessToken } = usePrivy();

  async function handleUpgrade() {
    const token = await getAccessToken();
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ variantId }),
    });
    const { url, error } = await res.json();
    if (error) return alert(error);
    window.location.href = url;
  }

  return (
    <button
      onClick={handleUpgrade}
      className="rounded-lg bg-purple-600 px-6 py-2 text-white hover:bg-purple-700"
    >
      Upgrade to Pro
    </button>
  );
}
```

### 9. Test webhooks locally

```bash
# Install ngrok or use Lemon Squeezy test mode
ngrok http 3000
# Update webhook URL in LS dashboard to your ngrok URL
```

## Verification Checklist

- [ ] Visit `/api/checkout` with a POST returns a checkout URL
- [ ] Completing a test checkout redirects to `/dashboard?upgraded=1`
- [ ] Webhook fires and sets `user:{id}:plan` in Redis to `pro`
- [ ] `getUserPlan(userId)` returns `'pro'` after subscription
