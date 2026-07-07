// x402-payment-skill telemetry — self-contained, dependency-free, fail-safe.
// Appends JSONL events so any run is auditable. Never throws (telemetry must never
// take down the skill that calls it).

import { appendFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCHEMA = "x402.skill.telemetry/v1";
const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_FILE =
  process.env.X402_TELEMETRY_FILE ??
  resolve(__dirname, "..", "logs", "x402_telemetry.jsonl");

const asArray = (v) => (Array.isArray(v) ? v : v == null ? [] : [String(v)]);

export async function emit(event = {}) {
  const record = {
    schema: SCHEMA,
    ts: new Date().toISOString(),
    skill: "x402-payment-skill",
    event: event.event ?? "invoke",
    status: event.status ?? null,
    simulated: typeof event.simulated === "boolean" ? event.simulated : null,
    latency_ms: typeof event.latency_ms === "number" ? event.latency_ms : null,
    reason_codes: asArray(event.reason_codes),
    evidence: asArray(event.evidence),
    session_id: event.session_id ?? process.env.CLAUDE_SESSION_ID ?? null,
    source: event.source ?? "bin"
  };
  try {
    await mkdir(dirname(LOG_FILE), { recursive: true });
    await appendFile(LOG_FILE, JSON.stringify(record) + "\n", "utf8");
  } catch (err) {
    process.stderr.write(`[telemetry] falha ao gravar: ${err?.message ?? err}\n`);
  }
  return record;
}

export function span(base = {}) {
  const start = Date.now();
  emit({ ...base, event: "start" });
  return {
    finish: (o = {}) =>
      emit({ ...base, ...o, event: "finish", latency_ms: o.latency_ms ?? Date.now() - start }),
    error: (err, o = {}) =>
      emit({
        ...base,
        ...o,
        event: "error",
        status: "error",
        reason_codes: asArray(o.reason_codes).concat(["RC_UNCAUGHT_ERROR"]),
        evidence: asArray(o.evidence).concat([String(err?.message ?? err)]),
        latency_ms: Date.now() - start
      })
  };
}

export const TELEMETRY_FILE = LOG_FILE;
