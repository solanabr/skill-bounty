# Roadmap

What is intentionally **not** built in this release, and why. Each item is a direction, not shipped code —
the skill ships only what was verified to current.

## Near-term (verify interface, then build)

### Production anchor: minimal PDA program
Replace the Memo demo with a tiny program holding one account per agent: `{ head, count, updatedAt }`.
Queryable, access-controlled, ~constant rent. Build via installed `solana-dev` core skill (Anchor/Pinocchio). Verify the
current program toolchain at adoption time.

### Production anchor: compressed state
For high-frequency anchoring, commit roots to compressed state to cut cost. **Verify the current SDK**
before depending on it — do not assume an interface.

### SAID / Agent Registry binding
Push the hash-chained, outcome-resolved track record as reputation evidence. SAID Protocol and Solana's
Agent Registry exist; the on-chain evidence-push interface needs verification before integration. This
skill is complementary — it *produces* the calibration evidence such a registry could consume.

### On-chain resolution read (remove the capture step)
If Jupiter Predict exposes an on-chain program/IDL for resolutions, read `result` directly via RPC (not
geo-blocked), removing the operator capture step. As of 2026-06-30 no such program/IDL is documented.

## Explicitly out of scope (do not build for this scope)

### ZK policy-compliance proofs
Prove an agent's decision satisfied a policy without revealing the inputs. Significant scope; deferred.

### TEE-sealed inference
Bind the *execution* to the record (prove the agent ran the code/inputs it claims) via an attested
runtime. This closes the gap called out in [security.md](../skill/security.md): the ledger proves what was
recorded and anchored, not that the agent executed it. Deferred.
