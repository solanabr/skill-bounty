import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluate } from "../scripts/check-bounty.mjs";

function load(path) {
  return JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
}

test("accepts a liquid funded GitHub PR bounty", () => {
  const result = evaluate(load("../examples/good-solana-skill-bounty.json"));
  assert.equal(result.status, "GO");
  assert.ok(result.score >= 80);
});

test("parks real opportunities with manual upload blockers", () => {
  const result = evaluate(load("../examples/manual-blocker.json"));
  assert.equal(result.status, "PARK");
  assert.ok(result.findings.some((finding) => finding.code === "manual_blocker"));
});

test("rejects hidden context traps", () => {
  const result = evaluate(load("../examples/hidden-context-trap.json"));
  assert.equal(result.status, "NO_GO");
  assert.ok(result.findings.some((finding) => finding.code === "requires_system_context"));
});

test("rejects illiquid payouts", () => {
  const result = evaluate({
    title: "points only",
    official_url: "https://example.invalid",
    payout: { amount: 100, currency: "POINTS" },
    submission: { route: "github_pr" },
    evidence: { official_listing: true },
    competition: { direct_duplicate_prs: 0 },
    blockers: {}
  });
  assert.equal(result.status, "NO_GO");
});
