# Solana SaaS Skill — Entry Point

This skill helps you add a production SaaS layer on top of any Solana application. It covers the full stack: auth, payments, rate limiting, caching, deployment, analytics, and email.

## What Problem This Solves

Most Solana tooling focuses on programs, wallets, and on-chain mechanics. But the hardest part of building a Solana product is often the Web2 layer around it — how do you charge users? How do you rate-limit your API? How do you send emails when a subscription lapses? This skill answers those questions with production-tested patterns.

## Routing Table

Load the file that matches your current task:

| I need to... | Load |
|--------------|------|
| Add login (email + wallet) | [auth.md](auth.md) |
| Gate features by subscription plan | [auth.md](auth.md) + [payments.md](payments.md) |
| Set up subscriptions / one-time payments | [payments.md](payments.md) |
| Handle Lemon Squeezy webhooks | [payments.md](payments.md) |
| Protect API routes from abuse | [rate-limiting.md](rate-limiting.md) |
| Cache expensive queries / RPC calls | [database.md](database.md) |
| Store user data server-side | [database.md](database.md) |
| Env var wiring, webhook runtime, preview isolation on Vercel | [deployment.md](deployment.md) |
| Add usage analytics / funnels | [analytics.md](analytics.md) |
| Send transactional emails | [email.md](email.md) |
| Find SDK docs / links | [resources.md](resources.md) |

## Canonical Project Structure

```
my-solana-app/
├── app/
│   ├── layout.tsx              # Wrap with <Providers>
│   ├── providers.tsx           # PrivyProvider + PostHogProvider
│   ├── login/page.tsx          # Login UI
│   ├── dashboard/page.tsx      # Protected route
│   └── api/
│       ├── webhooks/
│       │   └── lemonsqueezy/route.ts
│       └── [...other]/route.ts
├── lib/
│   ├── privy.ts               # Server-side auth helpers
│   ├── ratelimit.ts           # Upstash Ratelimit instance
│   ├── redis.ts               # Upstash Redis instance
│   ├── lemonsqueezy.ts        # LS client + helpers
│   └── resend.ts              # Email client
├── middleware.ts               # Route protection + rate limiting
└── .env.local                  # See CLAUDE.md for required vars
```

## Quick Reference — Package Install

```bash
# Auth
npm install @privy-io/react-auth

# Payments
npm install @lemonsqueezy/lemonsqueezy.js

# Rate limiting + caching
npm install @upstash/ratelimit @upstash/redis

# Email
npm install resend react-email @react-email/components

# Analytics
npm install posthog-js posthog-node

# Error tracking
npm install @sentry/nextjs
```

## Decision Guide

**Lemon Squeezy vs Stripe**
- Default to Lemon Squeezy for new Solana products — no Stripe Atlas/LLC required, global payouts, handles VAT/sales tax
- Use Stripe when you need ACH, invoicing, or enterprise contract billing

**Privy vs Dynamic vs Phantom-only**
- Privy: when you want email login + embedded wallets for non-crypto users
- Dynamic: when you need multi-chain or enterprise SSO
- Wallet-only: when your audience is 100% crypto-native

**Upstash Redis vs PlanetScale/Postgres**
- Redis: rate limiting, caching, leaderboards, feature flags, ephemeral state
- Postgres: relational data, complex queries, audit logs, financial records

**PostHog vs Mixpanel vs Amplitude**
- PostHog: open-source, self-hostable, feature flags + recordings bundled. Default.
- Mixpanel: when you need best-in-class funnel analysis only
- Amplitude: when enterprise requires it
