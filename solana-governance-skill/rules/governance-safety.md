---
description: "Non-negotiable safety constraints for any code or operation that authors, votes on, executes, or moves funds through SPL Governance / Realms."
globs: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.rs"]
exclude: ["**/node_modules/**", "**/dist/**", "**/target/**"]
appliesWhen: "The file or task imports/uses @realms-today/spl-governance, spl-governance, a governance program ID, or otherwise touches DAO proposals, voting, or treasury."
---

# Governance Safety Rules (enforced)

When writing or reviewing governance code, these are hard constraints — not suggestions.

## Always
1. **Resolve `getGovernanceProgramVersion` before building or decoding** any governance
   instruction. Branch all SDK calls on the returned version.
2. **Gate every proposal/treasury submission on `simulateTransaction`.** Simulate the full
   instruction array; if `value.err !== null`, abort and report — never sign or send.
3. **Use the native treasury PDA** (not the governance account) as the authority/owner for
   mints, token accounts, and program upgrade authority.
4. **Decode every `InstructionData`** in a proposal before approving — they execute
   atomically; a malicious instruction can ride with a benign one.
5. **Verify each `ProposalTransaction.execution_status` independently** after execution.
   Never infer proposal health from `proposal.state` (ghost-proposal trap).
6. **Treat `description_link` as untrusted.** Reconcile against decoded bytes.
7. **Use the active SDK** `@realms-today/spl-governance` with `@solana/web3.js@^1.95`.

## Never
1. Never use the abandoned `@solana/spl-governance@0.3.28`, and never pair the active SDK
   with `@solana/web3.js` v2.x (peer-deps `^1.22`).
2. Never set `useDenyOption=false` on a proposal that carries executable instructions
   (the program rejects `InsertTransaction`).
3. Never treat `holdUpTime` as slots — it is **seconds** (`u32`).
4. Never hardcode a program ID, PDA seed, or package version marked **[VERIFY]/[OPEN]**
   into a production path without on-chain / source confirmation. Prefer SDK helpers
   (e.g. `getNativeTreasuryAddress`) over manual PDA derivation.
5. Never present a CPI to an unknown/unallowlisted `programId` as safe.
6. Never commit keypairs or secrets (`.gitignore` covers common wallet patterns).

## On uncertainty
If a required fact is **[VERIFY]/[OPEN]** (program ID byte-exactness, treasury seed
literal, live binary version, plugin program IDs, SDK field names), verify it in-session
against source/chain and report what you found — do not assert it from memory.
