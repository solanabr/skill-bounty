# PR to solanabr/solana-ai-kit

**Title:** `feat: add solana-fiat-rails-skill to registry`

**Body:**

```
Adds solana-fiat-rails-skill to skill-registry.json.

Covers USDC/USDG → NGN (Monnify, Paystack, Flutterwave, OPay) and BRL (PIX)
off-ramp/on-ramp patterns, webhook reconciliation, KYC compliance, and float architecture.
```

**File to edit:** `.claude/skills/skill-registry.json`

**Entry to add inside `entries: []`:**

```json
{
  "id": "solana-fiat-rails",
  "name": "Solana Fiat Rails Skill",
  "type": "skill",
  "domain": "payments/offramp",
  "description": "Bridge USDC/USDG to NGN (Nigeria) and BRL (Brazil) via Monnify, Paystack, Flutterwave, OPay, and PIX. Covers disbursements, webhook reconciliation, KYC compliance, and float architecture.",
  "source": "https://github.com/YOUR_USERNAME/solana-fiat-rails-skill",
  "install": {
    "method": "submodule",
    "command": "git submodule add https://github.com/YOUR_USERNAME/solana-fiat-rails-skill .claude/skills/ext/solana-fiat-rails-skill",
    "env": []
  },
  "license": "MIT",
  "maintainer": "solanabr",
  "signal": {
    "stars": null,
    "last_commit": "2026-06-26",
    "reputability": "org"
  },
  "default_installed": false,
  "safety": "No token custody. Works with provider APIs only.",
  "tags": ["payments", "nigeria", "brazil", "pix", "monnify", "reconciliation", "offramp", "stablecoins"]
}
```
