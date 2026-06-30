// Unit tests for cu-diff. Run: `node --test` from this directory (Node >= 18).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs, parseReport, diff } from "./cu-diff.mjs";

const SAMPLE = `# Compute Units

| Name | CUs | Delta |
|------|-----|-------|
| derive_slow | 12136 | - |
| derive_fast | 1651 | - |
`;

test("parseReport extracts name -> cu from a Mollusk markdown table", () => {
  const m = parseReport(SAMPLE);
  assert.equal(m.get("derive_slow"), 12136);
  assert.equal(m.get("derive_fast"), 1651);
  assert.equal(m.size, 2);
});

test("parseReport ignores the separator row and trims pipes", () => {
  const m = parseReport(SAMPLE);
  assert.ok(!m.has("------"));
});

test("parseReport throws on a table with no data rows", () => {
  assert.throws(() => parseReport("| Name | CUs |\n|---|---|\n"));
});

test("parseReport reads only the FIRST (newest) table when a report has multiple runs", () => {
  // Mollusk appends newest on top. We must read the top block, not the old one.
  const multi = `#### newer run

| Name | CUs | Delta |
|------|------|-------|
| derive_slow | 24265 | +21,129 |
| derive_fast | 12335 | +10,687 |

#### older run

| Name | CUs | Delta |
|------|------|-------|
| derive_slow | 3136 | - new - |
| derive_fast | 1648 | - new - |
`;
  const m = parseReport(multi);
  assert.equal(m.get("derive_slow"), 24265);
  assert.equal(m.get("derive_fast"), 12335);
  assert.equal(m.size, 2);
});

test("diff flags a regression past the absolute threshold", () => {
  const base = new Map([["ix", 1000]]);
  const cur = new Map([["ix", 2000]]);
  const { regressed, results } = diff(base, cur, 2, 500);
  assert.equal(regressed, true);
  assert.equal(results[0].status, "REGRESSED");
  assert.equal(results[0].delta, 1000);
});

test("diff allows an increase within max-abs (noise tolerance)", () => {
  const base = new Map([["ix", 1000]]);
  const cur = new Map([["ix", 1400]]); // +400 < max(500, 2%)
  const { regressed } = diff(base, cur, 2, 500);
  assert.equal(regressed, false);
});

test("diff allows an increase within max-pct on a large instruction", () => {
  const base = new Map([["ix", 100000]]);
  const cur = new Map([["ix", 101000]]); // +1000 < 2% of 100000 (=2000)
  const { regressed } = diff(base, cur, 2, 500);
  assert.equal(regressed, false);
});

test("diff marks improvements and never fails on them", () => {
  const base = new Map([["ix", 12136]]);
  const cur = new Map([["ix", 1651]]); // the cached-bump win
  const { regressed, results } = diff(base, cur, 2, 500);
  assert.equal(regressed, false);
  assert.equal(results[0].status, "improved");
});

test("diff reports new and removed instructions without failing", () => {
  const base = new Map([["old", 100]]);
  const cur = new Map([["new", 200]]);
  const { regressed, results } = diff(base, cur, 2, 500);
  assert.equal(regressed, false);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, ["new", "removed"]);
});

test("parseArgs defaults max-pct=2 and max-abs=500", () => {
  const a = parseArgs(["--baseline", "b.md", "--current", "c.md"]);
  assert.equal(a.maxPct, 2);
  assert.equal(a.maxAbs, 500);
  assert.equal(a.baseline, "b.md");
});
