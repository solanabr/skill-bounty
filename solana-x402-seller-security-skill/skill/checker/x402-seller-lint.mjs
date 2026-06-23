#!/usr/bin/env node
/**
 * x402-seller-lint — heuristic security checker for x402 SELLERS on Solana/EVM.
 *
 * Scans seller-side source for the weaknesses formalized in:
 *   arXiv:2605.30998 (5 Security Invariants I1..I5)
 *   arXiv:2605.11781 (Five Attacks + mitigations M1..M6)
 * plus Solana-specific money-safety (base58 case sensitivity, multi-rail parity).
 *
 * Pure analysis: reads files, runs regex rules, prints a report. No network,
 * no code execution of the target, no secrets. A clean report is necessary,
 * NOT sufficient — pair with review and on-chain verification.
 *
 * Usage:
 *   node x402-seller-lint.mjs <file-or-dir> [more...]
 *   node x402-seller-lint.mjs --json <file-or-dir>
 *   echo "<code>" | node x402-seller-lint.mjs -      (read stdin)
 *
 * Exit code: 0 = GO, 1 = NO-GO (a CRITICAL or HIGH finding), 2 = usage error.
 */
import { readFileSync, statSync, readdirSync } from "node:fs";
import { join, extname } from "node:path";
import { lintSource, SEVERITY } from "./rules.mjs";

const CODE_EXT = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx"]);
const SKIP_DIR = new Set(["node_modules", ".git", "dist", "build", "coverage"]);

function collectFiles(target, acc) {
    let st;
    try {
        st = statSync(target);
    } catch {
        return acc;
    }
    if (st.isDirectory()) {
        const base = target.split(/[\\/]/).pop();
        if (SKIP_DIR.has(base)) return acc;
        for (const entry of readdirSync(target)) collectFiles(join(target, entry), acc);
    } else if (CODE_EXT.has(extname(target))) {
        acc.push(target);
    }
    return acc;
}

function readStdin() {
    try {
        return readFileSync(0, "utf-8");
    } catch {
        return "";
    }
}

const SEV_ORDER = [SEVERITY.CRITICAL, SEVERITY.HIGH, SEVERITY.MEDIUM, SEVERITY.LOW];
const SEV_TAG = {
    CRITICAL: "[CRITICAL]",
    HIGH: "[HIGH]    ",
    MEDIUM: "[MEDIUM]  ",
    LOW: "[LOW]     ",
};

function printText(perFile, totals) {
    for (const { file, result } of perFile) {
        if (result.findings.length === 0) {
            console.log(`\n  OK  ${file}`);
            continue;
        }
        console.log(`\n  ${result.verdict === "NO-GO" ? "FAIL" : "WARN"}  ${file}`);
        const ordered = [...result.findings].sort(
            (a, b) => SEV_ORDER.indexOf(a.severity) - SEV_ORDER.indexOf(b.severity) || a.line - b.line,
        );
        for (const f of ordered) {
            console.log(`    ${SEV_TAG[f.severity]} L${f.line}  ${f.rule}`);
            console.log(`              ${f.message}`);
            console.log(`              invariant: ${f.invariant} | fix: ${f.mitigation}`);
            console.log(`              ref: ${f.paper}`);
            if (f.evidence) console.log(`              > ${f.evidence}`);
        }
    }
    console.log("\n" + "-".repeat(72));
    console.log(
        `  TOTAL  CRITICAL=${totals.CRITICAL} HIGH=${totals.HIGH} MEDIUM=${totals.MEDIUM} LOW=${totals.LOW}`,
    );
    const verdict = totals.CRITICAL + totals.HIGH > 0 ? "NO-GO" : "GO";
    console.log(`  VERDICT: ${verdict}` + (verdict === "GO" ? "  (no blocking findings)" : "  (fix CRITICAL/HIGH before shipping)"));
    console.log("  NOTE: heuristic linter, not a proof. Clean != safe. Review + verify on-chain.");
    console.log("-".repeat(72) + "\n");
}

function main(argv) {
    const args = argv.slice(2);
    const asJson = args.includes("--json");
    const targets = args.filter((a) => a !== "--json");

    if (targets.length === 0) {
        console.error("usage: x402-seller-lint [--json] <file-or-dir>... | -");
        process.exit(2);
    }

    const perFile = [];
    const totals = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };

    if (targets.length === 1 && targets[0] === "-") {
        const result = lintSource(readStdin());
        perFile.push({ file: "<stdin>", result });
        for (const k of SEV_ORDER) totals[k] += result.counts[k];
    } else {
        const files = [];
        for (const t of targets) collectFiles(t, files);
        if (files.length === 0) {
            console.error("no source files found in: " + targets.join(", "));
            process.exit(2);
        }
        for (const file of files.sort()) {
            let text = "";
            try {
                text = readFileSync(file, "utf-8");
            } catch {
                continue;
            }
            const result = lintSource(text);
            perFile.push({ file, result });
            for (const k of SEV_ORDER) totals[k] += result.counts[k];
        }
    }

    const verdict = totals.CRITICAL + totals.HIGH > 0 ? "NO-GO" : "GO";

    if (asJson) {
        console.log(JSON.stringify({ verdict, totals, files: perFile }, null, 2));
    } else {
        printText(perFile, totals);
    }
    process.exit(verdict === "NO-GO" ? 1 : 0);
}

// Run only when invoked directly (not when imported by tests).
const invokedDirectly =
    process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("x402-seller-lint.mjs");
if (invokedDirectly) main(process.argv);

export { collectFiles };
