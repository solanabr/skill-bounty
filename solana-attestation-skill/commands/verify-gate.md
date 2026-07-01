---
description: Add an attestation-based access gate (client-side and/or on-chain) to an app or program.
---

Add a Solana Attestation Service gate to the user's app or program.

1. Read `skill/verifier.md` and `skill/privacy-and-trust.md`.
2. Determine the stakes: **client-side** gating is fine for low-stakes content;
   **on-chain** (program-side, derive-and-read) is required for anything that
   mints or moves value or is regulated.
3. Collect: the **trusted credential** pubkey(s) the app will accept, the expected
   schema, and which field(s) gate access (e.g. `is_verified`, `tier >= n`).
4. Implement the verification invariant in full: trusted credential + expected
   schema + `is_paused == false` + not expired + (for users) Sign-in-with-Solana.
   Do not gate on existence alone.
5. For on-chain gating, derive the attestation PDA inside the program and assert
   `owner == SAS program`, discriminator, trusted `credential`, and expiry —
   validate field offsets against the live `attestation.rs` and test on devnet.

Output the gate code plus a short note on what an attacker could try (fake
credential, paused schema, expired attestation, wallet ≠ subject) and how the gate
blocks each.
