# solana-cu-optimizer-skill — developer tasks
# All paths are relative to the repo root; run `make` from here.

PROGRAM_MANIFEST := tools/examples/pda-bench/Cargo.toml
BENCHER_MANIFEST := tools/bencher/Cargo.toml
SBF_OUT_DIR := $(CURDIR)/tools/examples/pda-bench/target/deploy
BASELINE := tools/bencher/baseline.md
CURRENT := tools/bencher/out/compute_units.md
# Pinned SBF platform-tools (bundles Rust >= 1.85 for solana-program 4.0.0 / edition2024).
# Override if your Agave install ships newer default tools: `make bench TOOLS_VERSION=v1.55`.
TOOLS_VERSION ?= v1.54

.PHONY: help build-sbf bench baseline diff eval test test-node clean

help:
	@echo "Targets:"
	@echo "  build-sbf   Build the pda-bench program (cargo build-sbf)"
	@echo "  bench       Build + run the Mollusk CU bencher -> $(CURRENT)"
	@echo "  baseline    Copy the latest bench report to $(BASELINE) (intentional refresh)"
	@echo "  diff        Gate current report vs baseline (fails on regression)"
	@echo "  eval        Run the full reproducible eval (build, bench, assert, gate)"
	@echo "  test        Run all tests (node unit tests)"
	@echo "  clean       Remove build + bench outputs"

build-sbf:
	cargo build-sbf --tools-version $(TOOLS_VERSION) --manifest-path $(PROGRAM_MANIFEST)

bench: build-sbf
	SBF_OUT_DIR=$(SBF_OUT_DIR) cargo run --quiet --manifest-path $(BENCHER_MANIFEST)
	@echo "report: $(CURRENT)"

baseline: bench
	cp $(CURRENT) $(BASELINE)
	@echo "baseline updated: $(BASELINE)"

diff:
	node tools/cu-diff/cu-diff.mjs --baseline $(BASELINE) --current $(CURRENT)

eval:
	node tools/evals/verify.mjs

test: test-node

test-node:
	cd tools/cu-diff && node --test

clean:
	rm -rf tools/examples/pda-bench/target tools/bencher/target tools/bencher/out tools/evals/out
