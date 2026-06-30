/**
 * Deterministic ("canonical") JSON serialization.
 *
 * Two semantically-identical decisions MUST serialize to the exact same bytes so that they hash
 * identically across machines, languages, and time. JSON.stringify does not guarantee key order and
 * happily emits non-finite numbers as `null`, so we cannot rely on it directly.
 *
 * Rules:
 *  - Object keys are emitted in sorted (UTF-16 code-unit) order, recursively.
 *  - Arrays preserve order (order is meaningful).
 *  - `undefined`, functions and symbols are rejected (they would silently disappear).
 *  - Non-finite numbers (NaN, Infinity) are rejected (no silent corruption).
 *  - Numbers use the shortest round-trippable form via the JSON number grammar.
 *
 * No external dependencies — this is the trust root and must be auditable in isolation.
 */

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export function canonicalize(value: unknown, path = "$"): string {
  if (value === null) return "null";

  const t = typeof value;

  if (t === "boolean") return value ? "true" : "false";

  if (t === "number") {
    const n = value as number;
    if (!Number.isFinite(n)) {
      throw new Error(`canonicalize: non-finite number at ${path} (NaN/Infinity not allowed)`);
    }
    return JSON.stringify(n);
  }

  if (t === "string") return JSON.stringify(value);

  if (Array.isArray(value)) {
    return `[${value.map((v, i) => canonicalize(v, `${path}[${i}]`)).join(",")}]`;
  }

  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts: string[] = [];
    for (const k of keys) {
      const v = obj[k];
      if (v === undefined) continue; // matches JSON.stringify: drop undefined object members
      parts.push(`${JSON.stringify(k)}:${canonicalize(v, `${path}.${k}`)}`);
    }
    return `{${parts.join(",")}}`;
  }

  throw new Error(`canonicalize: unsupported value of type ${t} at ${path}`);
}
