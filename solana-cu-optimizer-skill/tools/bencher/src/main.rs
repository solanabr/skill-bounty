//! cu-bencher — benchmarks the compute-unit cost of each instruction in the `pda-bench`
//! example program using the real `mollusk-svm-bencher` 0.13.4 harness.
//!
//! Prerequisite: build the program first so its `.so` exists, and point Mollusk at it:
//!   cargo build-sbf --manifest-path tools/examples/pda-bench/Cargo.toml
//!   export SBF_OUT_DIR="$PWD/tools/examples/pda-bench/target/deploy"
//!
//! Then run from the repo root (the Makefile does both for you):
//!   cargo run --manifest-path tools/bencher/Cargo.toml
//!
//! Output: `tools/bencher/out/compute_units.md` — a `Name | CUs | Delta` table.

use mollusk_svm::Mollusk;
use mollusk_svm_bencher::MolluskComputeUnitBencher;
// Granular solana crates pinned to the versions mollusk-svm 0.13.4 uses (see Cargo.toml),
// so these types unify with mollusk's bench API.
use solana_account::Account;
use solana_instruction::Instruction;
use solana_pubkey::Pubkey;

// Must match pda-bench's seeds so the canonical bump we compute is the one the program
// validates against.
const SEED_A: &[u8] = b"vault";
const SEED_B: &[u8] = b"benchmark";

fn main() {
    // Deterministic id for the loaded program. Any fixed value works as long as we use
    // the same id when computing the canonical bump below.
    let program_id = Pubkey::new_from_array([7u8; 32]);

    // Load the compiled program by id + .so basename ("pda_bench" => pda_bench.so).
    let mollusk = Mollusk::new(&program_id, "pda_bench");

    // Canonical bump for the fast path, computed off-chain exactly as a client would read
    // it from account state.
    let (_pda, bump) = Pubkey::find_program_address(&[SEED_A, SEED_B], &program_id);

    // variant 0 = slow (find_program_address); variant 1 = fast (create_program_address).
    let ix_slow = Instruction::new_with_bytes(program_id, &[0u8], vec![]);
    let ix_fast = Instruction::new_with_bytes(program_id, &[1u8, bump], vec![]);

    // Neither instruction references accounts.
    let accounts: Vec<(Pubkey, Account)> = vec![];

    MolluskComputeUnitBencher::new(mollusk)
        .bench(("derive_slow", &ix_slow, &accounts))
        .bench(("derive_fast", &ix_fast, &accounts))
        .must_pass(true)
        .out_dir("tools/bencher/out")
        .execute();

    println!("wrote tools/bencher/out/compute_units.md");
}
