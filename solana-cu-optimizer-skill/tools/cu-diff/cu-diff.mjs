#!/usr/bin/env node
// cu-diff — diff two Mollusk `compute_units.md` reports and gate on CU regressions.
//
// Zero dependencies (Node >= 18 built-ins only). Parses the Markdown table Mollusk writes
// (`| Name | CUs | Delta |`), compares each instruction's CUs in CURRENT vs BASELINE, and
// exits non-zero if any instruction regresses past --max-pct OR --max-abs (whichever is
// larger, to avoid noise on tiny instructions).
//
// Usage:
//   node cu-diff.mjs --baseline baseline.md --current out/compute_units.md \
//                    [--max-pct 2] [--max-abs 500] [--json]
//
// Exit codes: 0 = within budget, 1 = regression detected, 2 = usage/parse error.

import { readFileSync } from "node:fs";

// ---------- arg parsing ----------
function parseArgs(argv) {
  const args = { maxPct: 2, maxAbs: 500, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--baseline") args.baseline = argv[++i];
    else if (a === "--current") args.current = argv[++i];
    else if (a === "--max-pct") args.maxPct = Number(argv[++i]);
    else if (a === "--max-abs") args.maxAbs = Number(argv[++i]);
    else if (a === "--json") args.json = true;
    else if (a === "-h" || a === "--help") args.help = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  return args;
}

// ---------- markdown table parsing ----------
// Returns a Map<name, cus:number> from a Mollusk compute_units.md report.
// Mollusk APPENDS a new timestamped table on top for each run, so a report can contain
// multiple tables. We parse ONLY the first (newest) table block: find its header, then
// consume contiguous table rows until the block ends. Robust to extra columns and pipes;
// locates the "Name" and "CU" columns by header rather than position.
function parseReport(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());

  const cells = (line) =>
    line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());

  // Locate the first header row that has both a Name and a CU(s) column.
  let headerIdx = -1;
  let nameIdx = -1;
  let cuIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith("|")) continue;
    const h = cells(lines[i]).map((c) => c.toLowerCase());
    const n = h.findIndex((c) => c === "name");
    const u = h.findIndex((c) => c === "cus" || c === "cu" || c.includes("compute"));
    if (n !== -1 && u !== -1) {
      headerIdx = i;
      nameIdx = n;
      cuIdx = u;
      break;
    }
  }
  if (headerIdx === -1) throw new Error("no Name/CUs table header found in report");

  // Consume contiguous table rows after the header (newest block only); stop at the first
  // line that is not a table row.
  const out = new Map();
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const row = lines[i];
    if (!row.startsWith("|")) break; // end of this table block
    if (/^\|[\s:|-]+$/.test(row)) continue; // markdown separator
    const c = cells(row);
    const name = c[nameIdx];
    const cu = Number((c[cuIdx] || "").replace(/[^0-9.-]/g, ""));
    if (!name || Number.isNaN(cu)) continue;
    out.set(name, cu);
  }
  if (out.size === 0) throw new Error("parsed 0 data rows from report");
  return out;
}

// ---------- diff ----------
function diff(baseline, current, maxPct, maxAbs) {
  const results = [];
  let regressed = false;

  for (const [name, cur] of current) {
    if (!baseline.has(name)) {
      results.push({ name, baseline: null, current: cur, delta: null, pct: null, status: "new" });
      continue;
    }
    const base = baseline.get(name);
    const delta = cur - base;
    const pct = base === 0 ? 0 : (delta / base) * 100;
    const allowed = Math.max(maxAbs, (base * maxPct) / 100);
    const status = delta > allowed ? "REGRESSED" : delta < 0 ? "improved" : "ok";
    if (status === "REGRESSED") regressed = true;
    results.push({ name, baseline: base, current: cur, delta, pct, status });
  }
  // report instructions present in baseline but missing from current (info only)
  for (const [name, base] of baseline) {
    if (!current.has(name)) {
      results.push({ name, baseline: base, current: null, delta: null, pct: null, status: "removed" });
    }
  }
  return { results, regressed };
}

// ---------- rendering ----------
function renderMarkdown({ results, regressed }, maxPct, maxAbs) {
  const f = (n) => (n === null ? "—" : String(n));
  const fp = (p) => (p === null ? "—" : `${p >= 0 ? "+" : ""}${p.toFixed(2)}%`);
  const fd = (d) => (d === null ? "—" : `${d >= 0 ? "+" : ""}${d}`);
  let out = `| Name | baseline | current | Δ | Δ% | status |\n`;
  out += `|------|----------|---------|---|----|--------|\n`;
  for (const r of results) {
    out += `| ${r.name} | ${f(r.baseline)} | ${f(r.current)} | ${fd(r.delta)} | ${fp(r.pct)} | ${r.status} |\n`;
  }
  out += `\nThreshold: fail if Δ > max(${maxAbs} CU, ${maxPct}%).\n`;
  out += regressed
    ? `\n**Verdict: ❌ CU REGRESSION detected.**\n`
    : `\n**Verdict: ✅ within CU budget.**\n`;
  return out;
}

// ---------- main ----------
function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`cu-diff: ${e.message}`);
    process.exit(2);
  }
  if (args.help || !args.baseline || !args.current) {
    console.log(
      "Usage: cu-diff --baseline <file.md> --current <file.md> [--max-pct 2] [--max-abs 500] [--json]"
    );
    process.exit(args.help ? 0 : 2);
  }

  let baseline, current;
  try {
    baseline = parseReport(readFileSync(args.baseline, "utf8"));
    current = parseReport(readFileSync(args.current, "utf8"));
  } catch (e) {
    console.error(`cu-diff: failed to read/parse reports: ${e.message}`);
    process.exit(2);
  }

  const result = diff(baseline, current, args.maxPct, args.maxAbs);

  if (args.json) {
    console.log(JSON.stringify({ ...result, maxPct: args.maxPct, maxAbs: args.maxAbs }, null, 2));
  } else {
    console.log(renderMarkdown(result, args.maxPct, args.maxAbs));
  }
  process.exit(result.regressed ? 1 : 0);
}

// Export pure functions for unit testing; only run main when invoked directly.
export { parseArgs, parseReport, diff };

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
