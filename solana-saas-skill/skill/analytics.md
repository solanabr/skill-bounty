# Analytics — PostHog + Vercel Analytics

## PostHog

### Installation

```bash
npm install posthog-js posthog-node
```

### Setup

```ts
// lib/posthog.ts (server-side)
import { PostHog } from 'posthog-node';

export const posthog = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  flushAt: 1,
  flushInterval: 0, // flush immediately in serverless
});
```

```tsx
// app/providers.tsx — add PostHog client provider
'use client';
import posthog from 'posthog-js';
import { PostHogProvider } from 'posthog-js/react';
import { useEffect } from 'react';

function PostHogSetup({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      person_profiles: 'identified_only',
      capture_pageview: false, // handled by PostHogPageview below
    });
  }, []);

  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}
```

### Page View Tracking (App Router)

```tsx
// components/posthog-pageview.tsx
'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { usePostHog } from 'posthog-js/react';
import { useEffect } from 'react';

export function PostHogPageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const posthog = usePostHog();

  useEffect(() => {
    if (pathname && posthog) {
      const url = `${pathname}${searchParams.toString() ? `?${searchParams}` : ''}`;
      posthog.capture('$pageview', { $current_url: url });
    }
  }, [pathname, searchParams, posthog]);

  return null;
}
```

Add to your root layout (inside Suspense):

```tsx
// app/layout.tsx
import { Suspense } from 'react';
import { PostHogPageview } from '@/components/posthog-pageview';

// inside layout:
<Suspense fallback={null}>
  <PostHogPageview />
</Suspense>
```

### Identify Users

```tsx
// After login — tie events to the user
'use client';
import { usePostHog } from 'posthog-js/react';
import { usePrivy } from '@privy-io/react-auth';
import { useEffect } from 'react';

export function IdentifyUser() {
  const { user, authenticated } = usePrivy();
  const posthog = usePostHog();

  useEffect(() => {
    if (authenticated && user) {
      posthog.identify(user.id, {
        email: user.email?.address,
        wallet: user.wallet?.address,
        created_at: user.createdAt,
      });
    } else {
      posthog.reset();
    }
  }, [authenticated, user, posthog]);

  return null;
}
```

### Custom Events

```tsx
'use client';
import { usePostHog } from 'posthog-js/react';

// Track any meaningful action
const posthog = usePostHog();

// Button click
posthog.capture('upgrade_clicked', {
  plan: 'pro',
  location: 'dashboard_banner',
});

// Feature used
posthog.capture('prediction_submitted', {
  market_id: marketId,
  outcome: selectedOutcome,
});

// Conversion
posthog.capture('subscription_started', {
  plan: 'pro',
  amount_usd: 19,
});
```

### Server-Side Events

```ts
// In API routes / webhook handlers
import { posthog } from '@/lib/posthog';

// After subscription webhook
await posthog.capture({
  distinctId: userId,
  event: 'subscription_activated',
  properties: {
    plan: 'pro',
    source: 'lemonsqueezy_webhook',
  },
});
await posthog.shutdown(); // flush in serverless
```

### Feature Flags

```tsx
'use client';
import { useFeatureFlagEnabled } from 'posthog-js/react';

function NewFeature() {
  const enabled = useFeatureFlagEnabled('new-dashboard');
  if (!enabled) return null;
  return <div>New dashboard UI</div>;
}
```

Server-side feature flag check:

```ts
import { PostHog } from 'posthog-node';
const ph = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY!);

const enabled = await ph.isFeatureEnabled('new-dashboard', userId);
await ph.shutdown();
```

### Group Analytics (Team/Org)

```ts
posthog.group('company', organizationId, { name: orgName, plan });
posthog.capture('feature_used', { feature: 'export' });
```

## Vercel Analytics

Zero-config — no extra packages for basic page analytics:

```bash
npm install @vercel/analytics @vercel/speed-insights
```

```tsx
// app/layout.tsx
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
```

Enable in Vercel Dashboard → Project → Analytics tab → Enable.

## Key Events to Track

| Event | When | Properties |
|-------|------|------------|
| `user_signed_up` | After first login | `method: 'email' \| 'wallet'` |
| `upgrade_clicked` | CTA click | `plan`, `location` |
| `subscription_started` | Webhook: subscription_created | `plan`, `amount` |
| `subscription_cancelled` | Webhook: subscription_cancelled | `plan`, `reason` |
| `api_request` | API route hit | `endpoint`, `plan` |
| `feature_used` | Core product action | `feature_name` |
| `payment_failed` | Webhook: payment_failed | `plan` |

## Funnel Setup (in PostHog Dashboard)

1. Insights → New Insight → Funnel
2. Steps: `user_signed_up` → `upgrade_clicked` → `subscription_started`
3. Filter by time range and properties

## Common Issues

| Issue | Fix |
|-------|-----|
| Events not appearing | Check `NEXT_PUBLIC_POSTHOG_KEY` starts with `phc_`; verify host URL |
| Pageviews duplicated | Set `capture_pageview: false` in `posthog.init()` and use the manual `PostHogPageview` component |
| User not identified | Call `posthog.identify()` after login, before `capture()` calls |
| Server events not flushing | Call `await posthog.shutdown()` at end of serverless function |
| Feature flags not loading | Flags are loaded async — use `useFeatureFlagEnabled` hook which handles loading state |
