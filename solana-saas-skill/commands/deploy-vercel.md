# Command: /deploy-vercel

Deploy a Next.js Solana SaaS project to Vercel with all environment variables configured.

## Pre-Deploy Checklist

Run through this before every production deploy:

```
AUTH
[ ] NEXT_PUBLIC_PRIVY_APP_ID set in Vercel (Production)
[ ] PRIVY_APP_SECRET set in Vercel (Production, server-only)
[ ] Privy allowed origins includes production domain

PAYMENTS
[ ] LEMONSQUEEZY_API_KEY set (Production)
[ ] LEMONSQUEEZY_WEBHOOK_SECRET set (Production)
[ ] NEXT_PUBLIC_LEMONSQUEEZY_STORE_ID set
[ ] NEXT_PUBLIC_LS_PRO_VARIANT_ID set
[ ] Lemon Squeezy webhook URL updated to production domain

INFRASTRUCTURE
[ ] UPSTASH_REDIS_REST_URL set
[ ] UPSTASH_REDIS_REST_TOKEN set
[ ] NEXT_PUBLIC_URL set to production domain (https://yourdomain.com)

EMAIL
[ ] RESEND_API_KEY set
[ ] Resend domain verified

ANALYTICS
[ ] NEXT_PUBLIC_POSTHOG_KEY set
[ ] NEXT_PUBLIC_POSTHOG_HOST set
[ ] Vercel Analytics enabled in dashboard
```

## Deploy Steps

### 1. Push to GitHub

```bash
git add .
git commit -m "feat: ready for production"
git push origin main
```

### 2. Import to Vercel

1. Go to https://vercel.com/new
2. Click "Import" on your GitHub repo
3. Framework: Next.js (auto-detected)
4. Root directory: `.` (unless monorepo)
5. DO NOT change build command — Vercel handles it

### 3. Set Environment Variables

In the Vercel import screen → Environment Variables section, add all variables from the checklist above.

Or after deploy: Project → Settings → Environment Variables.

**Scope rules:**
- Production secrets (API keys, webhook secrets): Production only
- `NEXT_PUBLIC_` vars: All environments (Production, Preview, Development)
- `NEXT_PUBLIC_URL`: Set separately for each environment

### 4. Set Domain

After first deploy:
- Project → Settings → Domains → Add your domain
- Update DNS (Vercel provides the records)
- Update `NEXT_PUBLIC_URL` env var to the new domain
- Redeploy (Settings → Deployments → Redeploy)

### 5. Update External Services

After domain is live:

**Privy:**
- dashboard.privy.io → your app → Settings → Allowed Origins
- Add: `https://yourdomain.com`

**Lemon Squeezy:**
- app.lemonsqueezy.com → Store → Settings → Webhooks
- Update URL to: `https://yourdomain.com/api/webhooks/lemonsqueezy`

**Resend:**
- resend.com → Domains → verify `yourdomain.com` (add DNS records)

### 6. Verify Deploy

```bash
# Check these URLs respond correctly:
curl https://yourdomain.com                           # → 200
curl https://yourdomain.com/api/webhooks/lemonsqueezy # → 405 (GET not allowed)
curl https://yourdomain.com/dashboard                 # → 302 to /login (auth working)
```

## vercel.json (optional)

Only create if you need custom settings:

```json
{
  "regions": ["iad1"],
  "functions": {
    "app/api/webhooks/**": {
      "maxDuration": 30,
      "runtime": "nodejs20.x"
    }
  }
}
```

## Redeploy After Env Var Changes

```bash
# Via CLI
vercel --prod

# Or: Vercel Dashboard → Deployments → latest → ... → Redeploy
```

## Preview Deployments

PRs automatically get preview URLs. To make auth work on previews:
- Add `https://*.vercel.app` to Privy allowed origins
- Use a separate Upstash database for preview environments

## Common Deploy Issues

| Issue | Fix |
|-------|-----|
| Build fails: missing env var | Add the var to Vercel env settings and redeploy |
| 404 on API routes | Ensure no `output: 'export'` in `next.config.ts` |
| Webhook 401 | `LEMONSQUEEZY_WEBHOOK_SECRET` not matching — check for trailing whitespace |
| Auth redirect loop | `NEXT_PUBLIC_URL` wrong or Privy allowed origins missing production domain |
| Middleware not running | Check `matcher` pattern in `middleware.ts` |
| Function timeout | Add `"maxDuration": 30` to `vercel.json` for slow routes |
