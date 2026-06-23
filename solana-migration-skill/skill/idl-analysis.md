# IDL Analysis & Breaking Change Detection

> **Load this file when**: The user provides old and new IDLs, asks what changed, asks if they need to `realloc`, or asks about discriminator issues.

---

## 1. Anchor IDL Structure

An Anchor 0.31 IDL JSON has the following top-level shape:

```json
{
  "address": "<PROGRAM_ID>",
  "metadata": {
    "name": "my_program",
    "version": "0.2.0",
    "spec": "0.1.0"
  },
  "accounts": [...],
  "instructions": [...],
  "types": [...],
  "events": [...],
  "errors": [...]
}
```

For migration analysis, focus on `accounts` and `types`.

---

## 2. Discriminator Calculation

Anchor 8-byte discriminators are derived from the SHA-256 hash of the account name:

```
discriminator = sha256("account:<StructName>")[0..8]
```

**Critical**: If a struct is **renamed** in the new IDL, its discriminator changes. All existing accounts become unrecognizable to the new program — this is a silent, catastrophic breaking change.

### Example

```typescript
import { createHash } from "crypto";

function discriminator(structName: string): Buffer {
  return Buffer.from(
    createHash("sha256")
      .update(`account:${structName}`)
      .digest()
      .subarray(0, 8)
  );
}

// Old struct: "UserState" → [113, 231, 175, 12, 29, 89, 200, 4]
// New struct: "UserProfile" → [88, 14, 199, 201, 73, 10, 255, 169]
// These do NOT match — all old accounts are now invisible to the new program.
```

**Rule**: Never rename an account struct unless you explicitly plan for discriminator migration.

---

## 3. Borsh Type Size Reference Table

Use this table to calculate account size deltas when fields are added or removed.

| Type | Bytes | Notes |
|---|---|---|
| `bool` | 1 | |
| `u8` / `i8` | 1 | |
| `u16` / `i16` | 2 | |
| `u32` / `i32` | 4 | |
| `u64` / `i64` | 8 | Most common for lamports, timestamps |
| `u128` / `i128` | 16 | |
| `f32` | 4 | |
| `f64` | 8 | |
| `Pubkey` | 32 | |
| `[u8; N]` | N | Fixed byte array |
| `String` | 4 + len | 4-byte length prefix + UTF-8 bytes |
| `Vec<T>` | 4 + (N × sizeof(T)) | 4-byte length prefix + elements |
| `Option<T>` | 1 + sizeof(T) | 1-byte discriminant; always allocates full T size |
| `Option<T>` (None) | 1 | Only discriminant stored if None |
| Nested struct | sum of fields | No padding in Borsh |
| Enum (unit) | 1 | Just the discriminant byte |
| Enum (with data) | 1 + max(variant sizes) | Always max variant size |

**Account total size** = 8 (discriminator) + sum of all field sizes

### Anchor `#[account]` space macro

In Anchor, prefer using the `space` macro or a `space()` method:

```rust
#[account]
pub struct UserState {
    pub owner: Pubkey,          // 32
    pub balance: u64,           // 8
    pub last_active: i64,       // 8  ← NEW in v2
    pub tier: u8,               // 1
    pub bump: u8,               // 1
}

impl UserState {
    pub const SPACE: usize = 8 + 32 + 8 + 8 + 1 + 1; // 58 bytes
}
```

---

## 4. Breaking vs Non-Breaking Change Taxonomy

### ✅ Non-Breaking (no migration needed)
- Adding a new **instruction** (no account layout change)
- Adding a new **account type** (existing accounts untouched)
- Changing **instruction logic** without changing account struct
- Adding or removing **events**
- Changing error messages or error codes

### ⚠️ Breaking — Requires Migration

| Change | Type | What to Do |
|---|---|---|
| **Add field** to existing account struct | Layout change | `realloc` to larger size, initialize new field |
| **Remove field** from existing account struct | Layout change | `realloc` to smaller size, reclaim rent |
| **Change field type** (e.g., `u32` → `u64`) | Layout change | `realloc` (if size changed), re-serialize data |
| **Rename account struct** | Discriminator change | Custom migration or use old name with `#[account(discriminator = [...])]` |
| **Reorder fields** | Layout change | Full re-serialization of all accounts |
| **Change `Vec` to fixed array** | Layout change | Full re-serialization |
| **Wrap field in `Option`** | Layout change | Add 1-byte prefix per field |

---

## 5. Step-by-Step IDL Analysis Workflow

When the user provides old and new IDLs, follow this process:

### Step 1: Extract account types from both IDLs

```typescript
// Parse both IDLs
const oldIdl = JSON.parse(oldIdlJson);
const newIdl = JSON.parse(newIdlJson);

const oldAccounts = new Map(oldIdl.accounts.map(a => [a.name, a]));
const newAccounts = new Map(newIdl.accounts.map(a => [a.name, a]));
```

### Step 2: Detect renamed accounts (discriminator changes)

```typescript
const oldNames = new Set(oldAccounts.keys());
const newNames = new Set(newAccounts.keys());

const removed = [...oldNames].filter(n => !newNames.has(n));
const added   = [...newNames].filter(n => !oldNames.has(n));

// If removed.length > 0 and added.length > 0 → probable rename
// Flag each removed account as a potential discriminator break
```

### Step 3: For each matching account, compare fields

```typescript
function getFields(account: any): Map<string, string> {
  // Resolve through IDL `types` if account.type.kind === "struct"
  const fields = account.type?.fields ?? [];
  return new Map(fields.map(f => [f.name, JSON.stringify(f.type)]));
}

for (const [name, newAccount] of newAccounts) {
  if (!oldAccounts.has(name)) continue; // New account type — skip
  
  const oldFields = getFields(oldAccounts.get(name));
  const newFields = getFields(newAccount);

  // Find added, removed, and changed fields
  for (const [field, type] of newFields) {
    if (!oldFields.has(field)) {
      console.log(`  + ADDED: ${field}: ${type}`);
    } else if (oldFields.get(field) !== type) {
      console.log(`  ~ CHANGED: ${field}: ${oldFields.get(field)} → ${type}`);
    }
  }
  for (const field of oldFields.keys()) {
    if (!newFields.has(field)) {
      console.log(`  - REMOVED: ${field}`);
    }
  }
}
```

### Step 4: Calculate size delta

```typescript
function fieldSize(type: any): number {
  if (typeof type === "string") {
    const sizes: Record<string, number> = {
      bool: 1, u8: 1, i8: 1, u16: 2, i16: 2,
      u32: 4, i32: 4, u64: 8, i64: 8,
      u128: 16, i128: 16, f32: 4, f64: 8,
      publicKey: 32, bytes: 32,
    };
    return sizes[type] ?? 0;
  }
  if (type.option) return 1 + fieldSize(type.option);
  if (type.array) return type.array[1] * fieldSize(type.array[0]);
  if (type.vec) return 4; // Minimum; runtime-variable
  return 0;
}

const oldSize = 8 + [...getFields(oldAccount).values()].reduce(...);
const newSize = 8 + [...getFields(newAccount).values()].reduce(...);
const delta = newSize - oldSize;
// delta > 0 → need realloc + fund rent; delta < 0 → realloc reclaims rent
```

### Step 5: Produce a structured change summary

Present your findings in this format:

```
Migration Analysis for MyProgram v1.0 → v2.0
═══════════════════════════════════════════════

Account: UserState
  ✅ Discriminator: UNCHANGED (struct name unchanged)
  + ADDED:   last_active: i64 (+8 bytes)
  + ADDED:   tier: u8 (+1 byte)
  → Size change: 49 → 58 bytes (+9 bytes)
  → Additional rent per account: ~0.000064 SOL
  → Action required: realloc + initialize new fields

Account: VaultConfig
  ✅ No layout changes
  → Action required: None

───────────────────────────────────────────────
SUMMARY:
  Accounts requiring migration: 1 (UserState)
  Accounts unchanged: 1 (VaultConfig)
  Maximum rent cost (50,000 accounts × 0.000064 SOL): ~3.2 SOL
  Strategy recommendation: Lazy migration (if >10,000 accounts)
```

---

## 6. Discriminator Migration (Struct Rename)

If a struct was renamed, you have two options:

### Option A: Custom discriminator override (Anchor 0.31+)

```rust
#[account(discriminator = [113, 231, 175, 12, 29, 89, 200, 4])]
pub struct UserProfile { // was UserState
    // ...
}
```

This tells Anchor to use the **old** discriminator bytes for the renamed struct, making old accounts readable without migration.

### Option B: Two-phase migration

1. Deploy new program that accepts **both** old and new discriminators
2. Run migration script to rewrite all accounts with new discriminator
3. Deploy final program that only accepts new discriminator

> **See**: [eager-migration.md](eager-migration.md) or [lazy-migration.md](lazy-migration.md) for script generation.
