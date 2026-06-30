//! pda-bench — a minimal native Solana program that demonstrates the single most common
//! compute-unit win: caching a PDA bump instead of re-searching for it.
//!
//! One entrypoint, two code paths selected by `instruction_data[0]`. Each path derives
//! `ITERS` PDAs (a realistic instruction often derives several), which makes the
//! per-derivation cost difference large and stable to measure:
//!   0 = derive_slow: `Pubkey::find_program_address` searches for the bump every call.
//!   1 = derive_fast: `Pubkey::create_program_address` with the known bump from
//!       `instruction_data[1]` — the "store the bump in account state and reuse it" pattern.
//!
//! `core::hint::black_box` is used so the optimizer cannot elide the repeated derivations.
//! Neither path touches any accounts, so the benchmark isolates derivation cost.
//! Built for `solana-program` 4.0.0 — build with `cargo build-sbf`.

#![allow(unexpected_cfgs)]

use solana_program::{
    account_info::AccountInfo, entrypoint, entrypoint::ProgramResult,
    program_error::ProgramError, pubkey::Pubkey,
};

/// Seeds for the demonstration PDA. The bencher uses the SAME seeds off-chain to compute
/// the canonical bump it passes into the fast path.
pub const SEED_A: &[u8] = b"vault";
pub const SEED_B: &[u8] = b"benchmark";

/// Number of PDA derivations per instruction. Deriving several PDAs is realistic and makes
/// the per-derivation cost difference clearly measurable.
pub const ITERS: usize = 8;

entrypoint!(process_instruction);

pub fn process_instruction(
    program_id: &Pubkey,
    _accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    use core::hint::black_box;

    let (variant, rest) = instruction_data
        .split_first()
        .ok_or(ProgramError::InvalidInstructionData)?;

    match variant {
        // SLOW: search for the canonical bump on every derivation.
        0 => {
            let mut acc = 0u8;
            for _ in 0..ITERS {
                let (pda, _bump) = Pubkey::find_program_address(&[SEED_A, SEED_B], program_id);
                acc ^= black_box(pda.to_bytes()[0]);
            }
            black_box(acc);
            Ok(())
        }
        // FAST: reuse the known bump (as if read from account state).
        1 => {
            let bump = *rest.first().ok_or(ProgramError::InvalidInstructionData)?;
            let mut acc = 0u8;
            for _ in 0..ITERS {
                let pda = Pubkey::create_program_address(&[SEED_A, SEED_B, &[bump]], program_id)
                    .map_err(|_| ProgramError::InvalidSeeds)?;
                acc ^= black_box(pda.to_bytes()[0]);
            }
            black_box(acc);
            Ok(())
        }
        _ => Err(ProgramError::InvalidInstructionData),
    }
}
