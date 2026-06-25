# Vercel SaaS Configuration

> **Generic Vercel / Next.js deployment** is covered by `ext/vercel` (vercel-labs/agent-skills). This file covers only the SaaS-specific configuration: wiring Privy, Lemon Squeezy, and Upstash together in a Vercel project correctly.

## The SaaS Env Var Problem

A Solana SaaS product has three categories of secrets that interact in non-obvious ways. Getting any of them wrong breaks auth, payments, or rate limiting silently.

```
CATEGORY A — Client-safe (NEXT_PUBLIC_ prefix, bundled into browser JS)
  NEXT_PUBLIC_PRIVY_APP_ID
  NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID
  NEXT_PUBLIC_LS_PRO_VARIANT_ID
  NEXT_PUBLIC_LS_ENTERPRISE_VARIANT_ID
  NEXT_PUBLIC_POSTHOG_KEY
  NEXT_PUBLIC_POSTHOG_HOST
  NEXT_PUBLIC_URL                    ← needed for checkout redirect URLs

CATEGORY B — Server-only (no prefix, never reaches the browser)
  PRIVY_APP_SECRET                   ← server-side token verification
  LEMONSQUEEZY_API_KEY               ← checkout creation
  LEMONSQUEEZY_WEBHOOK_SECRET        ← HMAC signature verification
  RESEND_API_KEY                     ← email sending
  SENTRY_AUTH_TOKEN                  ← source map uploads

CATEGORY C — Edge-compatible server secrets (used in middleware too)
  UPSTASH_REDIS_REST_URL             ← rate limiting runs at the edge
  UPSTASH_REDIS_REST_TOKEN
```

All three categories must be set in Vercel → Project → Settings → Environment Variables. Category C must be present in the edge runtime — Upstash REST API works there, Node.js `ioredis` does not.

## Runtime Selection for SaaS Routes

This is the most common misconfiguration in Solana SaaS apps:

```ts
// Webhook handlers MUST be Node.js — they use crypto.timingSafeEqual
// app/api/webhooks/lemonsqueezy/route.ts
export const runtime = 'nodejs';

// Rate limiting middleware CAN be edge — Upstash REST is edge-compatible
// middleware.ts — no runtime export needed (edge is default)

// Auth middleware CAN be edge — cookie check only
// middleware.ts — no runtime export needed

// Most API routes — default is fine (Node.js in Next.js 15)
// Only add 'edge' when you need lower latency and don't use Node APIs
```

**Rule**: If your route calls `crypto.createHmac`, `crypto.timingSafeEqual`, or any `node:` import — it must be Node.js runtime.

## Webhook Handler Config

Lemon Squeezy webhooks need extra time. Add to `vercel.json`:

```json
{
  "functions": {
    "app/api/webhooks/**": {
      "maxDuration": 30,
      "runtime": "nodejs20.x"
    }
  }
}
```

Without this, webhook handlers time out at Vercel's default 10s limit — fine locally, fails in production under load.

## Post-Deploy: Wire Up External Services

After every new domain or redeploy with a new URL, update three places:

### 1. Privy — Allowed Origins

dashboard.privy.io → your app → Settings → Allowed Origins:
```
https://yourdomain.com
https://your-app-*.vercel.app   ← for preview deployments
```

Missing this causes: login modal loads but auth never completes.

### 2. Lemon Squeezy — Webhook URL

app.lemonsqueezy.com → Store → Settings → Webhooks → edit endpoint:
```
https://yourdomain.com/api/webhooks/lemonsqueezy
```

Missing this causes: checkouts complete but subscriptions never activate (Redis plan key never set).

### 3. Resend — Domain Verification

resend.com → Domains → Add Domain → add DNS records:
- SPF, DKIM, DMARC records to your domain registrar

Missing this causes: emails land in spam or are rejected outright.

## Preview Environment Isolation

Preview deployments should not touch production data:

```bash
# In Vercel env var settings, set scope per variable:

# Production scope only:
LEMONSQUEEZY_API_KEY=live_xxx
UPSTASH_REDIS_REST_URL=https://prod-xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=prod_token

# Preview + Development scope:
LEMONSQUEEZY_API_KEY=test_xxx         # LS test mode key
UPSTASH_REDIS_REST_URL=https://dev-xxx.upstash.io   # separate DB
UPSTASH_REDIS_REST_TOKEN=dev_token
```

LS test mode lets you complete fake checkouts without real payments. Separate Upstash DB ensures preview webhooks don't corrupt production user plan data.

## SaaS Deploy Checklist

```
ENV VARS
[ ] All CATEGORY A vars set (all environments)
[ ] All CATEGORY B vars set (Production scope)
[ ] All CATEGORY C vars set (all environments — edge middleware needs them)
[ ] NEXT_PUBLIC_URL = https://yourdomain.com (Production)
[ ] NEXT_PUBLIC_URL = https://your-app-<hash>.vercel.app (Preview — use VERCEL_URL)

RUNTIME
[ ] Webhook handler has: export const runtime = 'nodejs'
[ ] No webhook handler uses @upstash/redis with ioredis adapter (use REST)

EXTERNAL SERVICES
[ ] Privy allowed origins: production domain + *.vercel.app
[ ] LS webhook URL updated to production domain
[ ] LS webhook events: subscription_created, subscription_updated,
    subscription_cancelled, subscription_payment_success,
    subscription_payment_failed
[ ] Resend domain DNS records added and verified

SANITY CHECK
[ ] POST /api/checkout → returns checkout URL
[ ] Complete LS test checkout → Redis user plan updates to 'pro'
[ ] Visit /dashboard unauthenticated → redirects to /login
[ ] Rate limit test: 11 rapid requests to /api/* → 11th returns 429
```

## Dynamic NEXT_PUBLIC_URL for Previews

Hardcoding `NEXT_PUBLIC_URL` breaks checkout redirects on preview deployments. Use Vercel's built-in `VERCEL_URL` instead:

```ts
// lib/env.ts
export const appUrl =
  process.env.NEXT_PUBLIC_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
```

Use `appUrl` everywhere you need an absolute URL (checkout redirect, email links, webhook registration).

## Common SaaS-Specific Issues

| Issue | Fix |
|-------|-----|
| Auth completes but redirect loops | `NEXT_PUBLIC_URL` wrong; Privy allowed origins missing domain |
| Checkout works, plan never activates | LS webhook URL not updated after domain change |
| Webhook returns 401 | `LEMONSQUEEZY_WEBHOOK_SECRET` has trailing whitespace — trim it |
| Rate limiting not working on preview | `UPSTASH_REDIS_REST_URL` scoped to Production only — set for Preview too |
| Emails not sending | Resend domain not verified; check DNS propagation |
| Webhook times out | Add `"maxDuration": 30` in vercel.json for `app/api/webhooks/**` |
| `crypto` not found in middleware | Middleware runs on edge — move HMAC logic to a Node.js API route |
