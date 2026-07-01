# Job 4 — Drift: re-comprehend when the API changes

The first three jobs make *today's* call correct. Drift is what keeps it correct.
APIs move — a version bumps, a host migrates, a field is renamed or starts
returning `null`. The wrong response is to hand-patch the one call that broke; the
right one is to **re-comprehend the surface**.

## The mistake

An agent (or a developer) freezes a working request as a hardcoded template. Six
weeks later the provider ships v2, the old path 404s, and someone edits the single
broken field by hand — missing that *three other fields moved too*, or that the
whole base URL changed. Hand-patching treats a surface change as a typo.

Real example this skill encodes: Jupiter's swap API moved from
`quote-api.jup.ag/v6/quote` to `lite-api.jup.ag/swap/v1/quote`. Patching `/v6`→
`/swap/v1` on the old host still fails — the **host** changed too. The fix is to
re-read the current spec, not to diff one path. See [apis/jupiter.md](apis/jupiter.md).

## Detect drift from the failure signature

Different drifts fail differently. Read the signature before you "fix":

| Signature | Likely drift | Right move |
|---|---|---|
| `404` on a path that worked | path/version/host changed | re-discover the current endpoint |
| Field suddenly `null`/missing | response schema renamed/removed | re-read the response schema |
| `400` on an unchanged body | request schema tightened / new required field | re-read the request schema |
| `Deprecation` / `Sunset` header | scheduled removal | migrate now, before it 404s |
| `401`/`403` after it worked | auth scheme or host/scope changed | re-run Job 2 (access) |

The tell: a call that **used to work** now fails. That's drift, not a bad first
call — diagnose it as drift.

## The procedure

### 1. Confirm it's drift, not your bug

Did the request change? If not, and it used to work, the *API* changed. Check the
provider's changelog / deprecation headers / status page before touching the call.

### 2. Re-comprehend, don't hand-edit

Re-run **Job 1 (discovery) + Job 3 (shape)** against the *current* docs/spec:

- Pull the current OpenAPI or docs for the operation.
- Re-pick the method (the operation name or path may have moved).
- Re-derive the shape (placement/units/required may have changed together).

Editing one field assumes everything else held. After a version bump that's the
unsafe assumption. Re-derivation is cheap; a silently-wrong patched call is not.

### 3. Pin what you can, treat the rest as a drift risk

- **Pin a version** when the API offers one (`/swap/v1`, an `apiVersion` header).
  A pinned version is a stable contract until you choose to move.
- Treat an **unpinned/rolling base URL as a standing drift risk** — expect it to
  move and keep the re-comprehension path ready.
- Record the spec version you comprehended against, so the next drift is a diff
  against a known baseline, not a mystery.

### 4. Mechanize re-comprehension

The durable answer to drift is to not hand-maintain calls at all. Point
`gecko-surf` at the API's OpenAPI URL again and it regenerates first-call-correct
tools from the *current* spec — the version bump becomes a re-ingest, not a
patch. This is the difference between maintaining N hand-written calls and
re-running one comprehension step. See [gecko-surf-power-path.md](gecko-surf-power-path.md).

## The principle

A hand-patched call is a snapshot that rots. A **re-comprehension step** is a
process that survives change. When an API drifts, run the process — don't edit the
snapshot.

Back to the spine: [SKILL.md](SKILL.md) · or the power-path: [gecko-surf-power-path.md](gecko-surf-power-path.md).
