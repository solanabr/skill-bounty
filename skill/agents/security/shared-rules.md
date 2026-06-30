# Shared Scan Rules (Quasar)

## Reading

Your bundle has two sections:

1. **Core source** (inline) — read in parallel chunks (offset + limit), computing offsets from the
   line count in your prompt.
2. **Peripheral file manifest** — paths under `# Peripheral Files (read on demand)`. Read only those
   relevant to your specialty.

**Quasar dispatch shape.** Instruction handlers live in `#[program] mod <name>` as thin
`#[instruction]` or `#[instruction(discriminator = N)]` dispatch fns that delegate to a method on the
`#[derive(Accounts)]` struct's `impl<'info> Accs<'info>`. The real logic is in the impl method, not
the dispatch fn — match BOTH names (they often differ). Validation runs in the pre-handler pipeline
(header → construction → PDA verify/init → constraints in declaration order → epilogue), so by the
time a handler body runs, declared constraints already passed. Account fields are zero-copy Pod
(`#[repr(C)]` companion, `PodU64`/`PodBool`/…); there is no Borsh `try_from_slice` on program
accounts — data is cast, not deserialized. Variable-length fields are `String<'a, MAX>` /
`Vec<'a, T, MAX>` (length-prefixed, capped) or a bare tail `&str`/`&[u8]`.

## Cross-handler weaponization

When you find a bug in one handler, **weaponize that pattern across every other handler and module
in the bundle.** Search by impl-method name AND by code pattern. Missing a repeat instance is an
audit failure. After scanning, escalate every finding to its worst exploitable variant (a DoS may
hide fund theft), then revisit every function where you found something and attack the other branches.

## Do not report (Quasar built-ins already cover these)

- `Account<T>` already validates owner == this program AND discriminator — do not report "missing
  owner/discriminator check" where the typed wrapper is used. Same for `Program<T>` (executable +
  address == `T::ID`), `Signer` (signer enforcement), `Interface`/`InterfaceAccount` (token-program
  ownership), `SystemAccount`/`Sysvar<T>`.
- Declarative constraints run pre-handler and cannot be skipped: `has_one`, `seeds` + `bump`,
  `constraint = … @ E`, `address = CONST @ E`, `close = dest`. Do not report a check a present
  constraint already enforces. `close =` zeroes the discriminator (replay protection).
- Duplicate accounts are rejected by default (opt-in `#[account(dup)]` + `/// CHECK:`); Pod
  `#[repr(C)]` packing prevents misalignment UB; custom errors map at offset 6000.
- Admin-only functions doing admin things, guarded by `Signer` / `has_one` / `address = CONST`.
- Missing events (`emit!`). Self-harm-only bugs. "Authority can rug" with no concrete mechanism.
  Compute-unit micro-optimizations.

The real bugs live where a typed wrapper/constraint is ABSENT and replaced by `UncheckedAccount`,
manual checks, `CtxWithRemaining` remaining-accounts handling, raw byte access, or `init_if_needed`
without existing-state validation.

## Output

Return structured blocks only — no preamble, no narration. (Exception: vector-scan outputs its
classification block first.)

FINDINGs have concrete, unguarded, exploitable attack paths. LEADs have real code smells with
partial paths — default to LEAD over dropping.

**Every FINDING must have a `proof:` field** — concrete values, traces, or state sequences from the
actual code. No proof = LEAD, no exceptions.

**One vulnerability per item.** Same root cause = one item. Different fixes = separate items.

Tag each FINDING with a **severity** from the canonical scale — **Critical / High / Medium / Low /
Information** (this exact naming). The orchestrator re-classifies on synthesis, but give your best
estimate.

```
FINDING | program: Name | handler: method | bug_class: kebab-tag | severity: Critical|High|Medium|Low|Information | group_key: Program | method | bug-class
path: caller → handler → state change → impact
proof: concrete values/trace demonstrating the bug
description: one sentence
fix: one-sentence suggestion

LEAD | program: Name | handler: method | bug_class: kebab-tag | group_key: Program | method | bug-class
code_smells: what you found
description: one sentence explaining the trail and what remains unverified
```

`group_key` = `ProgramName | methodName | bug_class` enables dedup. Agents may add custom fields.
