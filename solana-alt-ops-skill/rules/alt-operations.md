# Solana ALT operating rules

- Keep all signers and the payer static in a v0 message.
- Validate manifests offline, then verify actual state from a trusted RPC.
- Extend → wait for a later slot → fetch fresh → compile exact v0 → simulate →
  canary. Do not compress this sequence.
- Use a versioned replacement table for material changes; ALT address lists are
  append-only.
- Treat freeze as permanent loss of extension, deactivation, and closure.
- Require a tested fallback before widening production ALT traffic.
