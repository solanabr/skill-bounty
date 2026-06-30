---
description: "Anchor the ledger's chain head on Solana devnet via the SPL Memo program and print the signature"
---

You are anchoring the decision ledger's chain head on-chain to make history tamper-evident.

## Overview
Commit `headHash(chain)` on-chain via a Memo instruction and return a real, explorer-linkable signature.

## Steps

1. **Compute the head.** `headHash(chain)` — one 32-byte commitment covering the whole history.

2. **Configure (no hardcoding).**
   - `SOLANA_RPC_URL` (default `https://api.devnet.solana.com`), `SOLANA_RPC_WS_URL`.
   - `SOLANA_KEYPAIR` → path to a funded devnet key. If unset, an ephemeral key is airdropped (devnet
     faucets are often rate-limited — prefer a funded `SOLANA_KEYPAIR` for a reliable run).
   - `SOLANA_AIRDROP_LAMPORTS` → devnet-only airdrop size for the ephemeral signer.

3. **Anchor.** `npm run anchor` (or call `anchorHead(headHashHex)` from
   [onchain-anchor.md](../skill/onchain-anchor.md)). The Memo program id is loaded from
   `MEMO_PROGRAM_ADDRESS` — never hardcoded.

4. **Record the artifact.** Print and save the signature and the explorer link
   `https://explorer.solana.com/tx/<sig>?cluster=devnet`. Cite it in docs as the proof of anchoring.
   Never fabricate a signature — if the run did not produce one, say so.

5. **Set a cadence.** Anchor every N decisions or M minutes; between anchors, `/verify-chain` covers
   integrity.

## Guardrails
- Devnet first; never airdrop or use an ephemeral key on mainnet.
- For a production anchor with ownership/queryability, use a minimal PDA program via
  installed `solana-dev` core skill.
- Two-strike rule: if funding/anchoring fails twice on the same cause, STOP and surface options.
