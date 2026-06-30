# CPI and account patterns

Loaded when the ladder's rungs 3 or 4 need more detail than fits in SKILL.md.

## Batching CPIs

If a handler calls another program once per item in a loop (e.g., transferring to N recipients, closing N accounts), check the called program's interface for a batched instruction before accepting "one CPI per item":

- Many SPL-style programs expose both a single-item and a batched form. Prefer the batched form if it exists.
- If no batched form exists and you control the called program too, consider whether the operation belongs inside this program instead of behind a CPI at all — collapsing two programs' worth of fixed overhead into one.
- If neither is possible, that's the load-bearing cost of calling an external program N times — accept it and move on rather than working around it with something less safe (e.g., skipping per-item validation to "save time").

## Zero-copy account design

`#[account(zero_copy)]` accounts are read in place rather than deserialized into a fresh struct, which avoids both the heap allocation and the copy. Tradeoffs to know before reaching for it:

- Zero-copy structs must be `#[repr(C)]` and have a fixed, predictable layout — no `Vec`, `String`, `Option<T>` with variable layout, or other dynamically-sized fields inside them.
- They're most worth it for accounts that are large, read/written frequently, or both. For a small, rarely-touched account, the complexity of zero-copy may not be worth it over a normal `Account<'info, T>` — this is a judgment call, not a rule to apply everywhere.
- Mutating a zero-copy account requires `load_mut()` and respecting Rust's borrow rules directly (no implicit clone-on-read) — read the surrounding code's existing zero-copy usage (if any) before introducing a new pattern that doesn't match it.

## Fixed-size arrays vs. Vec

When replacing a `Vec<T>` with a fixed-size array:

- Pick the bound from the actual product requirement (e.g., "this pool supports up to 50 participants"), not an arbitrary round number — and add a comment explaining where the bound came from, so a future reader doesn't assume it's load-bearing for a different reason.
- You'll usually need a separate `count: u32` (or similar) field to track how many of the array's slots are actually in use, since the array itself doesn't shrink/grow.
- If the bound genuinely can't be known ahead of time (truly unbounded growth), a fixed array is the wrong tool — don't force it. Say so and keep the `Vec`, noting the CU/heap tradeoff explicitly instead of silently leaving it unaddressed.
