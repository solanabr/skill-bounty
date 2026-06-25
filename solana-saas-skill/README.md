# solana-saas-skill

A Claude Code skill for building production SaaS products on top of Solana. Covers the full stack beyond the chain: auth, subscriptions, rate limiting, caching, deployment, analytics, and email.

> **Part of the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit)**

## The Problem This Solves

Most Solana tooling covers on-chain mechanics — programs, wallets, transactions. But the hardest part of shipping a Solana product is the layer around it: how do you authenticate users (crypto and non-crypto)? How do you charge for your API? How do you rate-limit abuse? How do you email users when their payment fails?

This skill fills that gap. It gives an AI coding agent deep, production-ready knowledge of the SaaS stack that ships alongside every serious Solana product.

```
┌─────────────────────────────────────────────────────────────────┐
│                     solana-saas-skill                           │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  SaaS Layer                                             │   │
│  │  ├── Auth (Privy — email + Solana wallet)               │   │
│  │  ├── Payments (Lemon Squeezy — subscriptions)           │   │
│  │  ├── Rate Limiting (Upstash Ratelimit)                  │   │
│  │  ├── Caching / KV (Upstash Redis)                       │   │
│  │  ├── Deployment (Vercel)                                │   │
│  │  ├── Analytics (PostHog + Vercel Analytics)             │   │
│  │  └── Email (Resend + React Email)                       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│                           ▼ use alongside                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  solana-dev-skill (core)                                │   │
│  │  ├── Programs (Anchor, Pinocchio)                       │   │
│  │  ├── Frontend SDK (@solana/kit)                         │   │
│  │  ├── Testing (LiteSVM, Mollusk)                         │   │
│  │  └── Security                                           │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## What's Included

### Skill Files (Progressive Loading)

| Skill | Description |
|-------|-------------|
| [auth.md](skill/auth.md) | Privy setup, email + wallet login, route protection, server-side verification, plan gating |
| [payments.md](skill/payments.md) | Lemon Squeezy checkout, webhook handling, subscription lifecycle, customer portal |
| [rate-limiting.md](skill/rate-limiting.md) | Upstash Ratelimit: sliding window, fixed window, per-user, per-plan, middleware |
| [database.md](skill/database.md) | Upstash Redis: cache-aside, counters, sorted sets, pipelines, key conventions |
| [deployment.md](skill/deployment.md) | Vercel: env vars, edge vs Node runtime, domains, preview deployments, deploy checklist |
| [analytics.md](skill/analytics.md) | PostHog: page views, identify, custom events, feature flags, server-side events |
| [email.md](skill/email.md) | Resend + React Email: welcome, payment confirmation, dunning, cancellation templates |
| [resources.md](skill/resources.md) | SDK docs, dashboard links, 2026 package versions |

### Agents

| Agent | Model | Purpose |
|-------|-------|---------|
| **saas-architect** | opus | Architecture decisions: data model, service boundaries, scaling |
| **monetization-advisor** | opus | Pricing strategy, freemium design, revenue model |

### Commands

| Command | Purpose |
|---------|---------|
| **/setup-auth** | Scaffold Privy auth in a Next.js project (end-to-end) |
| **/setup-payments** | Scaffold Lemon Squeezy checkout + webhook handler |
| **/deploy-vercel** | Pre-deploy checklist + deployment steps |

## Default Stack (2026)

| Layer | Choice | Why |
|-------|--------|-----|
| Auth | Privy v2 | Email + Solana wallet in one SDK; embedded wallets for non-crypto users |
| Payments | Lemon Squeezy | No LLC/Stripe Atlas required; global VAT handling; clean API |
| Rate Limiting | Upstash Ratelimit | Serverless, edge-compatible, analytics built-in |
| Caching | Upstash Redis | Pay-per-request, no cold starts, works in edge runtime |
| Deploy | Vercel | Zero-config Next.js; preview URLs; edge network |
| Analytics | PostHog | Self-hostable; feature flags + session recordings bundled |
| Email | Resend + React Email | Developer-first; React components for templates |

## Installation

### Recommended: Custom Install

```bash
git clone https://github.com/Darius123/solana-saas-skill
cd solana-saas-skill
./install-custom.sh
```

### Quick Install (defaults)

```bash
./install.sh        # interactive
./install.sh -y     # skip confirmation
```

Standard install places the skill in `~/.claude/skills/solana-saas/` and appends a reference to `~/.claude/CLAUDE.md`.

### Install Comparison

| Feature | `install.sh` | `install-custom.sh` |
|---------|--------------|---------------------|
| Location | `~/.claude/skills/` | Personal / Project / Custom |
| CLAUDE.md | `~/.claude/` | Choose or skip |
| Best for | Quick setup | Control over placement |

## Usage Examples

### Auth

```
"Add Privy login to my Next.js app with email and Solana wallet"
"How do I verify a Privy token in an API route?"
"Gate my /dashboard route — redirect unauthenticated users to /login"
"Add plan-based gating: only Pro users can call /api/export"
```

### Payments

```
"Set up Lemon Squeezy subscriptions with three tiers: Free, Pro ($19/mo), Enterprise"
"Build the webhook handler for subscription lifecycle events"
"Generate a checkout link and redirect the user to it"
"How do I add a 'Manage Billing' link that opens the customer portal?"
```

### Rate Limiting

```
"Rate limit my /api/chat route to 10 requests per 10 seconds"
"Apply per-user limits for authenticated requests, per-IP for anonymous"
"Give Pro users 100 req/min and Free users 10 req/min"
```

### Full SaaS Scaffold

```
"Scaffold a complete Solana SaaS with Privy auth, Lemon Squeezy Pro plan, Upstash rate limiting, and PostHog analytics"
```

## Repository Structure

```
solana-saas-skill/
├── CLAUDE.md                    # AI configuration (main entry point)
├── README.md                    # This file
├── LICENSE                      # MIT
├── install.sh                   # Standard installer
├── install-custom.sh            # Custom installer
│
├── skill/
│   ├── SKILL.md                # Progressive routing entry point
│   ├── auth.md                 # Privy auth
│   ├── payments.md             # Lemon Squeezy
│   ├── rate-limiting.md        # Upstash Ratelimit
│   ├── database.md             # Upstash Redis
│   ├── deployment.md           # Vercel
│   ├── analytics.md            # PostHog
│   ├── email.md                # Resend
│   └── resources.md            # Links and references
│
├── agents/
│   ├── saas-architect.md       # Architecture agent
│   └── monetization-advisor.md # Pricing/revenue agent
│
├── commands/
│   ├── setup-auth.md           # /setup-auth
│   ├── setup-payments.md       # /setup-payments
│   └── deploy-vercel.md        # /deploy-vercel
│
└── rules/
    └── typescript.md           # Next.js / TypeScript rules
```

## Related Skills

- [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — Core Solana development (programs, frontend SDK, testing)
- [solana-game-skill](https://github.com/solanabr/solana-game-skill) — Unity + React Native game development

## Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feat/my-addition-25-06-2026`
3. Follow the progressive disclosure pattern — new skill files should be small and focused
4. Submit a PR

## License

MIT — see [LICENSE](LICENSE)

---

Maintained by [Superteam Brazil](https://github.com/solanabr)
