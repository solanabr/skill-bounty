# Solana Launch Bundle and Rug Forensics Skill

An agent skill for the Solana AI Kit that inspects a token mint and decides,
with evidence, whether its launch was a coordinated bundle or a rug. You give it
a mint address, it reads the launch on-chain, and it comes back with a clear
verdict and the reasoning behind it.

## The problem it solves

A huge share of new pump.fun and Raydium launches are bundled. One person creates
the token and then buys up most of the supply in the same block, but they spread
those buys across a dozen freshly made wallets funded from one source moments
earlier. On a holder list it looks like a healthy crowd of early buyers. It is
not a crowd. It is one operator who dumps on everyone once retail piles in.

Most rug checkers count wallets and supply percentages. That is easy to game. The
scammer just splits across more wallets, or buys a little less to stay under a
threshold. So counting wallets misses the real bundles and flags innocent whales
at the same time.

## How it works

The core idea is to stop counting wallets and start resolving the entity behind
them. The wallets are a disguise. The money flow is not.

For each early buyer it traces who funded the wallet and who paid the fee, then
clusters wallets that share a funder or a fee payer into the single operator
actually controlling them. Concentration is then measured per operator, not per
raw wallet, which is what defeats wallet-splitting. It also excludes the bonding
curve, liquidity pools, and exchange hot wallets before clustering, so normal
plumbing and two unrelated people withdrawing from the same exchange are never
mistaken for one operator.

On top of the funding graph it layers several independent signals:

- Jito bundle detection (same-slot atomic buys with a tip to a Jito tip account)
- Bundler software fingerprint (a shared custom compute-budget signature)
- Wallet freshness (sniper wallets minted minutes before the launch)
- Buy timing (machine-regular intervals that no human produces)
- Mint and freeze authority status (can the dev still inflate supply or freeze
  your wallet)
- Coordinated dump detection (has the cluster already started selling)

Everything is weighed into a single risk score from 0 to 100 and one of three
verdicts: CLEAN_LAUNCH, SUSPICIOUS_LAUNCH, or MALICIOUS_BUNDLED. The verdict is
always returned with a cited reasoning chain, never a bare yes or no.

## How you run it

It runs four ways from the same engine:

- A CLI, for a quick check on one mint or a batch
- A live scanner (`npm run scan`) that sweeps a batch of fresh launches and ranks
  them by risk, so the bundles surface in one command
- An MCP server exposing `inspect_mint_security`, so Claude, Copilot, and Cursor
  can call it as a tool
- A native Solana Agent Kit plugin, added with `.use(SolanaBundleForensicsPlugin)`,
  so an agent can gate a buy on the verdict before it ever spends a dollar

## Why you can trust the numbers

The heavy lifting is a deterministic TypeScript engine, not a prompt, so the
entity counts, supply shares, and authority status come from code rather than a
model guessing. It comes with 11 unit tests and a clean typecheck. It is also
deliberately careful about false positives, and it ships frozen case studies that
replay real mainnet verdicts offline with no RPC key, a malicious bundle and a
clean launch shown side by side.

It is scoped to the launch window, the first 48 hours, and returns OUT_OF_SCOPE on
old or very high volume tokens instead of guessing on history it cannot read
reliably. A CLEAN_LAUNCH means no coordinated bundling was found, not that the
token is guaranteed safe, since it does not test for honeypots or liquidity pulls.
It is a forensic aid, not financial advice.

Full repo (code, README, installer, license):
https://github.com/arnold-nft/solana-bundle-forensics-skill
