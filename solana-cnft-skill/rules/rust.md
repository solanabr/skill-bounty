---
globs:
  - "**/*.rs"
exclude:
  - "**/target/**"
---

# Rust Code Standards for Solana cNFT Programs

These rules apply to all Rust code in the project, including tests.

## Error Handling

### NEVER use unwrap() or expect() in production code

```rust
// BAD
let value = some_option.unwrap();

// GOOD
let value = some_option.ok_or(ProgramError::InvalidArgument)?;
```

### Use Result types properly

```rust
pub fn process_instruction() -> Result<(), ProgramError> {
    Ok(())
}
```

## Arithmetic Safety

### ALWAYS use checked arithmetic

```rust
let total = a.checked_add(b).ok_or(MyError::Overflow)?;
let ratio = amount.checked_div(divisor).ok_or(MyError::DivisionByZero)?;
```

## Type Conversions

### Use try_into() for safe conversions

```rust
let value: u32 = large_u64.try_into().map_err(|_| MyError::ConversionError)?;
```

## Code Style

- Types: PascalCase
- Functions/variables: snake_case
- Constants: SCREAMING_SNAKE_CASE

## Testing

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_merkle_verification() {
        // unwrap() is OK in tests
        let result = verify_proof(proof, leaf).unwrap();
        assert!(result);
    }
}
```

## Formatting

```bash
cargo fmt && cargo clippy --all-targets -- -D warnings
```
