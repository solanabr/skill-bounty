#!/usr/bin/env node
// verify.mjs — reproducible eval for the cu-optimizer skill.
//
// Proves, on the runner's own toolchain (no hard-coded CU numbers):
//   1. The cached-bump optimization is real: derive_slow consumes materially more CU than
//      derive_fast (>= min_absolute_delta_cu AND >= min_ratio_slow_over_fast).
//   2. The regression gate works: cu-diff exits 0 on no-change and 1 on a planted regression.
//
// Requires the Agave toolchain (cargo build-sbf) + Rust. Run from the repo root:
//   node tools/evals/verify.mjs
// Exit: 0 = all assertions pass, 1 = assertion failed, 2 = environment/build error.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseReport } from "../cu-diff/cu-diff.mjs";

const expected = JSON.parse(readFileSync("tools/evals/expected.json", "utf8"));
const REPORT = "tools/bencher/out/compute_units.md";
const OUT = "tools/evals/out";

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: "pipe", encoding: "utf8", ...opts });
}

function fail(msg) {
  console.error(`\n❌ EVAL FAILED: ${msg}\n`);
  process.exit(1);
}

function envError(msg) {
  console.error(`\n⚠️  ENVIRONMENT: ${msg}\n`);
  process.exit(2);
}

// ---- 1. Build + bench (produces a fresh, real report) ----
console.log("→ building pda-bench (cargo build-sbf) and running the Mollusk bencher…");
try {
  run("make", ["bench"]);
} catch (e) {
  envError(
    `'make bench' failed — Agave toolchain (cargo build-sbf) and Rust must be installed.\n${e.stderr || e.message}`
  );
}

let report;
try {
  report = parseReport(readFileSync(REPORT, "utf8"));
} catch (e) {
  envError(`could not read/parse ${REPORT}: ${e.message}`);
}

// ---- 2. Assert the optimization is real ----
for (const name of expected.required_instructions) {
  if (!report.has(name)) fail(`report is missing required instruction '${name}'`);
}
const slow = report.get("derive_slow");
const fast = report.get("derive_fast");
const delta = slow - fast;
const ratio = fast === 0 ? Infinity : slow / fast;

console.log(`   measured: derive_slow=${slow} CU, derive_fast=${fast} CU, Δ=${delta}, ratio=${ratio.toFixed(2)}x`);

const a = expected.assertions;
if (a.slow_greater_than_fast && !(slow > fast)) fail(`expected derive_slow > derive_fast (got ${slow} vs ${fast})`);
if (delta < a.min_absolute_delta_cu) fail(`Δ ${delta} < required ${a.min_absolute_delta_cu} CU`);
if (ratio < a.min_ratio_slow_over_fast) fail(`ratio ${ratio.toFixed(2)}x < required ${a.min_ratio_slow_over_fast}x`);
console.log("   ✓ cached-bump optimization confirmed");

// ---- 3. Assert the regression gate works ----
mkdirSync(OUT, { recursive: true });

// 3a. No change → exit 0. Use the fresh report as its own baseline.
const noChange = runGate(REPORT, REPORT);
if (noChange !== expected.gate_behavior.no_change_exit_code) {
  fail(`gate on identical reports returned exit ${noChange}, expected ${expected.gate_behavior.no_change_exit_code}`);
}

// 3b. Planted regression → exit 1. Rewrite derive_fast to the slow number in a synthetic
//     baseline so the current report looks like a big regression vs that baseline... we
//     instead build a synthetic CURRENT that regresses vs the real baseline.
const regressed = `# CU\n\n| Name | CUs | Delta |\n|---|---|---|\n| derive_slow | ${slow} | - |\n| derive_fast | ${fast + 10000} | - |\n`;
const regressedPath = `${OUT}/regressed.md`;
writeFileSync(regressedPath, regressed);
const gate = runGate(REPORT, regressedPath);
if (gate !== expected.gate_behavior.regression_exit_code) {
  fail(`gate on a planted +10000 CU regression returned exit ${gate}, expected ${expected.gate_behavior.regression_exit_code}`);
}
console.log("   ✓ regression gate fires on a planted regression and passes on no-change");

console.log("\n✅ EVAL PASSED — optimization is real and the gate works on this toolchain.\n");
process.exit(0);

// runGate returns the exit code of cu-diff (0 ok, 1 regression).
function runGate(baseline, current) {
  try {
    run("node", ["tools/cu-diff/cu-diff.mjs", "--baseline", baseline, "--current", current]);
    return 0;
  } catch (e) {
    return typeof e.status === "number" ? e.status : 2;
  }
}
