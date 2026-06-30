# On-Chain Anchor

Anchoring the ledger's chain head on-chain makes the entire decision history tamper-evident against an
immutable, timestamped transaction: even an attacker who re-hashes the whole local chain cannot match a
head that was already committed on-chain.

Reference: [`src/anchor.ts`](../src/anchor.ts). Runnable: [`examples/anchor-root-memo.ts`](../examples/anchor-root-memo.ts) (`npm run anchor`).

## Demo path: SPL Memo (ship this first)

Cheap, universally verifiable, no custom program to deploy. The program id is loaded from the SDK
constant — **never hardcoded**:

```ts
import { MEMO_PROGRAM_ADDRESS, getAddMemoInstruction } from "@solana-program/memo";
// MEMO_PROGRAM_ADDRESS === "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr" (from the SDK, not a literal)
```

`anchorHead(headHashHex)` builds a Memo instruction `"<tag>:<headHash>"`, signs with the fee payer, and
sends on devnet via `@solana/kit`, returning the confirmed **signature** — the real artifact:

```
$ npm run anchor
Chain head to anchor: 9f3c…
Anchored on-chain.
  signature : <signature printed by the funded run>
  explorer  : https://explorer.solana.com/tx/<signature printed by the funded run>?cluster=devnet
```

### Config (no hardcoding)
| Env | Default | Purpose |
|-----|---------|---------|
| `SOLANA_RPC_URL` | `https://api.devnet.solana.com` | RPC endpoint |
| `SOLANA_RPC_WS_URL` | `wss://api.devnet.solana.com` | subscriptions (confirmation) |
| `SOLANA_KEYPAIR` | _(unset)_ | path to a funded 64-byte secret-key JSON; if unset, an ephemeral devnet key is airdropped |
| `SOLANA_AIRDROP_LAMPORTS` | `10000000` | devnet-only airdrop size for the ephemeral signer |

> Devnet airdrop faucets are frequently rate-limited. For a reliable run, set `SOLANA_KEYPAIR` to a
> funded devnet wallet, or point `SOLANA_RPC_URL` at a provider whose airdrop works. Never airdrop or
> use an ephemeral key on mainnet.

## What to anchor, and how often

Anchor the **chain head hash** (`headHash(chain)`), not the entries — one 32-byte commitment covers the
entire history. Anchor on a cadence (e.g. every N decisions or every M minutes); between anchors, local
`verify-chain` covers integrity and the last anchor bounds how far back forgery could even be attempted.

## Production paths (documented; verify SDK before adopting)

The Memo path writes to the ledger but stores no queryable state. For production, prefer:

1. **Minimal PDA** — a tiny program with one account per agent holding `{ head, count, updatedAt }`.
   Queryable, ~constant rent, supports access control. Build it with the installed `solana-dev` core skill
   (Anchor or Pinocchio) — do not reinvent program scaffolding here.
2. **Compressed state** — for high-frequency anchoring, commit roots to compressed state to cut cost.
   Verify the current SDK at adoption time before depending on it.

See [docs/roadmap.md](../docs/roadmap.md). Neither production path is shipped in this skill — they are
directions, and the skill is explicit about that rather than shipping unverified code.

## Delegation
Program development, account layout, rent, and on-chain tests are **core** concerns → solana-dev-skill.
This skill owns *what* to anchor (the head) and *why* (tamper-evidence), not how to write the program.
