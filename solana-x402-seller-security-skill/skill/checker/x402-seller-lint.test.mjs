/**
 * Tests for the x402 seller security checker.
 * Zero external deps: Node's built-in test runner + a seeded PRNG for property
 * tests (deterministic, reproducible, portable — no fast-check install needed).
 *
 * Run: node --test skill/checker/
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { lintSource, RULES, SEVERITY, BLOCKING } from "./rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, "fixtures");
const read = (name) => readFileSync(join(FIX, name), "utf-8");

function ruleIds(result) {
    return new Set(result.findings.map((f) => f.rule));
}

// ---------- Unit: the hardened fixture passes ----------

test("safe fixture => GO, zero CRITICAL, zero HIGH", () => {
    const r = lintSource(read("safe.mjs"));
    assert.equal(r.verdict, "GO", JSON.stringify(r.findings, null, 2));
    assert.equal(r.counts.CRITICAL, 0);
    assert.equal(r.counts.HIGH, 0);
});

// ---------- Unit: each vuln fixture trips its target rule ----------

const CASES = [
    ["vuln-r1-base58-lowercase.mjs", "R1_SOLANA_ADDRESS_LOWERCASE", SEVERITY.CRITICAL],
    ["vuln-r2-no-resource-binding.mjs", "R2_RESOURCE_BINDING_MISSING", SEVERITY.CRITICAL],
    ["vuln-r3-no-idempotency.mjs", "R3_PAYID_IDEMPOTENCY_MISSING", SEVERITY.CRITICAL],
    ["vuln-r4-verify-without-settle.mjs", "R4_VERIFY_WITHOUT_SETTLE", SEVERITY.HIGH],
    ["vuln-r5-grant-before-settle.mjs", "R5_OPTIMISTIC_GRANT_BEFORE_SETTLE", SEVERITY.HIGH],
    ["vuln-r6-caller-unbound-settle.mjs", "R6_CALLER_UNBOUND_SETTLEMENT", SEVERITY.HIGH],
    ["vuln-r7-multirail-amount-mismatch.mjs", "R7_MULTIRAIL_AMOUNT_MISMATCH", SEVERITY.HIGH],
    ["vuln-r8-cacheable-paid-response.mjs", "R8_PAID_RESPONSE_CACHEABLE", SEVERITY.MEDIUM],
    ["vuln-r9-no-freshness-window.mjs", "R9_FRESHNESS_WINDOW_MISSING", SEVERITY.MEDIUM],
    ["vuln-r10-noncanonical-replay-key.mjs", "R10_NONCANONICAL_REPLAY_KEY", SEVERITY.LOW],
];

for (const [file, ruleId, severity] of CASES) {
    test(`${file} trips ${ruleId}`, () => {
        const r = lintSource(read(file));
        assert.ok(ruleIds(r).has(ruleId), `expected ${ruleId}; got ${[...ruleIds(r)].join(",")}`);
        const f = r.findings.find((x) => x.rule === ruleId);
        assert.equal(f.severity, severity);
        // Blocking severities must force NO-GO.
        if (BLOCKING.includes(severity)) assert.equal(r.verdict, "NO-GO");
    });
}

test("MEDIUM/LOW-only findings do not block (verdict GO)", () => {
    for (const file of [
        "vuln-r8-cacheable-paid-response.mjs",
        "vuln-r9-no-freshness-window.mjs",
        "vuln-r10-noncanonical-replay-key.mjs",
    ]) {
        const r = lintSource(read(file));
        assert.equal(r.counts.CRITICAL, 0, file);
        assert.equal(r.counts.HIGH, 0, file);
        assert.equal(r.verdict, "GO", file);
    }
});

test("every rule has the metadata contract (id, severity, paper, mitigation)", () => {
    for (const rule of RULES) {
        assert.ok(rule.id && typeof rule.id === "string");
        assert.ok(Object.values(SEVERITY).includes(rule.severity));
        assert.ok(rule.paper && rule.invariant && rule.mitigation && rule.message);
        assert.equal(typeof rule.scan, "function");
    }
});

test("empty / non-string input is safe and returns GO", () => {
    for (const v of ["", null, undefined, 42, {}]) {
        const r = lintSource(v);
        assert.equal(r.verdict, "GO");
        assert.deepEqual(r.findings, []);
    }
});

// ---------- Property tests (seeded, deterministic) ----------

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const TOKENS = [
    "const x = 1;",
    "function f(a){ return a; }",
    "await facilitator.verify(p, req);",
    "res.json({ ok: true });",
    "// comment line",
    "import express from 'express';",
    "const k = [a, b].join(':');",
    "if (intent.resourceId !== req.path) return reply402(res);",
    "await facilitator.settle(p, req);",
    "res.set('Cache-Control', 'no-store, private');",
    "",
];

function randomProgram(rng, n) {
    let out = [];
    for (let i = 0; i < n; i++) {
        out.push(TOKENS[Math.floor(rng() * TOKENS.length)]);
    }
    return out.join("\n");
}

// P3: determinism — same input always yields identical report.
test("P3 determinism: lintSource is a pure function", () => {
    for (let seed = 1; seed <= 200; seed++) {
        const rng = mulberry32(seed);
        const prog = randomProgram(rng, 1 + Math.floor(rng() * 25));
        const a = lintSource(prog);
        const b = lintSource(prog);
        assert.deepEqual(a, b);
    }
});

// P2: R1 robustness — an unguarded base58 lowercase is ALWAYS caught (no silent
// false negative on the lost-funds rule), regardless of surrounding noise.
test("P2 R1 robustness: unguarded Solana lowercase is always flagged CRITICAL", () => {
    const VARS = ["acct", "dest", "treasury", "out", "req"];
    for (let seed = 1; seed <= 200; seed++) {
        const rng = mulberry32(seed);
        const prog = randomProgram(rng, Math.floor(rng() * 20));
        const indent = " ".repeat(Math.floor(rng() * 8));
        const v = VARS[Math.floor(rng() * VARS.length)];
        const field = ["payTo", "asset", "mint"][Math.floor(rng() * 3)];
        const bug = `${indent}${field}: String(${v}.${field}).toLowerCase(),`;
        const at = Math.floor(rng() * (prog.length + 1));
        const injected = prog.slice(0, at) + "\n" + bug + "\n" + prog.slice(at);
        const r = lintSource(injected);
        const r1 = r.findings.find((f) => f.rule === "R1_SOLANA_ADDRESS_LOWERCASE");
        assert.ok(r1, `seed ${seed}: R1 missed on: ${bug}`);
        assert.equal(r1.severity, "CRITICAL");
        assert.equal(r.verdict, "NO-GO");
    }
});

// P1: a guarded lowercase (EVM-only, behind an svm check) is NEVER flagged R1.
test("P1 no false positive: svm-guarded lowercase does not trip R1", () => {
    for (let seed = 1; seed <= 100; seed++) {
        const rng = mulberry32(seed);
        const prog = randomProgram(rng, Math.floor(rng() * 15));
        const guarded = "payTo: svm ? req.payTo : String(req.payTo).toLowerCase(),";
        const injected = prog + "\n" + guarded;
        const r = lintSource(injected);
        assert.ok(!r.findings.some((f) => f.rule === "R1_SOLANA_ADDRESS_LOWERCASE"), `seed ${seed}`);
    }
});
