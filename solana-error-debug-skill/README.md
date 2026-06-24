# solana-error-debug-skill

Decode, handle, and prevent Solana transaction errors. An addon skill for [solana-ai-kit](https://github.com/anomalyco/solana-ai-kit) that extends the core `solana-dev` skill with error-specific reference material and client-side decoding patterns.

## Problem

Solana RPC returns errors as opaque codes (`Custom(6004)`, `InstructionError: [0, {"Custom": 2006}]`). Developers must manually cross-reference Anchor source code, Solana documentation, and program IDLs to understand what failed. This skill provides a single reference for:

- Decoding `InstructionError` variants from RPC responses
- Mapping `Custom(N)` codes to Anchor constraint errors, account errors, and user-defined `#[error_code]` enums
- Catching and parsing errors in TypeScript clients (web3.js v1, Anchor, wallet-adapter)
- Simulating transactions before sending to catch failures early

## Prerequisites

- [solana-ai-kit](https://github.com/anomalyco/solana-ai-kit) with the `solana-dev` core skill installed

## Installation

```bash
# From the solana-ai-kit root
git submodule add https://github.com/anomalyco/solana-error-debug-skill .claude/skills/solana-error-debug
```

Or copy the `skill/` directory into your solana-ai-kit skills tree:

```bash
cp -r skill/ <solana-ai-kit>/.claude/skills/solana-error-debug/
```

## Structure

```
skill/
  SKILL.md              Entry point — task routing table, default stack
  error-reference.md    Error code taxonomy and lookup (256 lines)
  client-decoding.md    TypeScript/React error handling patterns (350 lines)
CLAUDE.md               Skill registration for solana-ai-kit
install.sh              Setup script
```

## Usage

The skill activates automatically when Claude detects Solana error debugging questions. Primary entry points:

| Task | File |
|------|------|
| Look up an error code | `skill/error-reference.md` |
| Decode `Custom(N)` from RPC | `skill/error-reference.md` |
| Catch errors in TypeScript | `skill/client-decoding.md` |
| Build a user-friendly error UI | `skill/client-decoding.md` |
| Simulate before sending | `skill/client-decoding.md` |

### Example: Decode a transaction error

```
User: "My transaction failed with Custom(6001)"

Claude (via error-reference.md):
  Custom(6001) = Anchor #[error_code] variant at index 1.
  Check your program's error_code enum — likely "InsufficientFunds".
```

### Example: Catch in TypeScript

```typescript
import { SendTransactionError } from "@solana/web3.js";

try {
  await sendAndConfirmTransaction(connection, tx, [payer]);
} catch (e) {
  const msg = (e as SendTransactionError).message;
  // "custom program error: 0x1771" → Custom(6001)
}
```

## License

MIT
