## tokens-xyz-skill

**Repo:** https://github.com/ahmadou5/tokens-xyz-skill

A Claude Code skill that turns any agent into an expert Tokens.xyz API consumer —
canonical token data, risk scoring, OHLCV charts, trending mints, and curated
asset lists (LSTs, RWAs, tokenized stocks, ETFs) for Solana builders.

### Problem it solves

Every Solana app needs to answer the same questions about tokens — what is this
mint, is it safe, what's it worth, what's trending — but agents working without
dedicated context consistently make errors:

- Using raw mint addresses as grouping keys instead of resolving to canonical `assetId`
- Calling individual per-mint endpoints in a loop instead of batch snapshots (N+1 pattern)
- Accessing `includes.{block}.data` without checking `ok: false` — causing silent failures
- Hardcoding API keys in frontend code instead of proxying server-side
- Not knowing the difference between `price-chart` (canonical, prefers stock market source) and `ohlcv` (on-chain, mint-scoped)
- Using `POST /market-snapshots` for 3 mints and `GET /variant-markets` for 300

### What's included

| File                              | Purpose                                                 |
| --------------------------------- | ------------------------------------------------------- |
| `skill/SKILL.md`                  | Progressive router — load only what's needed            |
| `skill/token-research.md`         | Search, resolve, asset detail, variants                 |
| `skill/risk-scoring.md`           | Risk summary, risk details, batch risk check            |
| `skill/market-data.md`            | OHLCV, price-chart, trending, markets                   |
| `skill/curated-lists.md`          | Majors, LSTs, RWAs, stocks, ETFs, metals                |
| `skill/batch-ops.md`              | POST market-snapshots (250 mints), variant-markets (50) |
| `skill/error-handling.md`         | Status codes, retry patterns, request IDs               |
| `agents/token-intelligence.md`    | Specialized agent                                       |
| `commands/token-check.md`         | /token-check scaffold command                           |
| `commands/portfolio-risk-scan.md` | /portfolio-risk-scan diagnostic command                 |
| `rules/api-key-safety.md`         | Enforced API key rules                                  |

### Accuracy

All skill content is derived directly from the Tokens.xyz API v1 documentation
and live endpoint behaviour — not from training data. Every endpoint path,
query parameter, response shape, and limit (250 mints for POST, 50 for GET) is
verified against the published API. Include block failure patterns (`ok: false`)
and singleton `assetId` handling are documented from observed API behaviour.

---

## Installation

### Option 1 — npx (recommended)

Run the interactive installer without adding a dependency to your project:

```bash
npx tokens-xyz-skill
```

The installer will:

- Ask whether to install globally (`~/.claude/skills/`) or into the current project (`./.claude/skills/`)
- Register the skill in your `CLAUDE.md` automatically
- Create a `.env` stub with `TOKENS_XYZ_API_KEY=your_key_here`
- Add `.env` entries to `.gitignore` to protect your key

### Option 2 — Install globally via npm

```bash
npm install -g tokens-xyz-skill
tokens-xyz-skill
```

Run `tokens-xyz-skill` once after installing to trigger the setup wizard.

### Option 3 — Into the Solana AI Kit (git submodule)

```bash
cd your-solana-ai-kit
git submodule add https://github.com/ahmadou5/tokens-xyz-skill .claude/skills/tokens-xyz
```

Then reference it in your root `CLAUDE.md`:

```markdown
## Skills

- `.claude/skills/tokens-xyz/skill/SKILL.md` — Tokens.xyz asset intelligence
```

---

## Manual CLAUDE.md registration

If you skipped the installer or are managing `CLAUDE.md` yourself, add this entry:

```markdown
## Skills

- `~/.claude/skills/tokens-xyz-skill/skill/SKILL.md` — Tokens.xyz asset intelligence
```

Adjust the path to match where the skill was installed.

MIT licensed.
