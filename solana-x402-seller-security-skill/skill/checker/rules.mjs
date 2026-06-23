/**
 * x402 seller security rules — heuristic, pure, deterministic, zero-dependency.
 *
 * Each rule maps a concrete code smell to a formally-defined x402 weakness from
 * the 2026 security literature:
 *
 *   [P1] "Free-Riding in the AI Economy: Demystifying Logic Flaws in x402-Enabled
 *        Payment Systems" — arXiv:2605.30998 (5 Security Invariants I1..I5).
 *   [P2] "Five Attacks on x402 Agentic Payment Protocol" — arXiv:2605.11781
 *        (Attacks I-A, I-B, II, III, IV ; mitigations M1..M6).
 *
 * This is a LINTER, not a proof. It flags dangerous patterns; a clean report is
 * necessary, not sufficient. Always pair with review + on-chain verification.
 *
 * A rule is a pure function (ctx) -> Finding[]. ctx = { text, lines, has(re),
 * firstLine(re) }. No I/O, no network, no clock — same input always yields the
 * same findings (Invariant: determinism, enforced by property tests).
 */

export const SEVERITY = Object.freeze({
    CRITICAL: "CRITICAL",
    HIGH: "HIGH",
    MEDIUM: "MEDIUM",
    LOW: "LOW",
});

/** Severities that force a NO-GO verdict. */
export const BLOCKING = Object.freeze([SEVERITY.CRITICAL, SEVERITY.HIGH]);

/** First 1-based line index matching `re`, or 0 if none. */
function firstLine(lines, re) {
    for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) return i + 1;
    }
    return 0;
}

/** All 1-based line indices matching `re`. */
function allLines(lines, re) {
    const out = [];
    for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) out.push(i + 1);
    }
    return out;
}

function mk(rule, line, evidence) {
    return {
        rule: rule.id,
        severity: rule.severity,
        invariant: rule.invariant,
        attack: rule.attack,
        mitigation: rule.mitigation,
        paper: rule.paper,
        message: rule.message,
        line,
        evidence: evidence || "",
    };
}

/**
 * R1 — Solana address lowercased (base58 corruption -> lost funds).
 * Solana-specific; the EVM-centric papers do not cover it. This is the original
 * production lesson: base58 is CASE-SENSITIVE, unlike EVM hex. A reflexive
 * `.toLowerCase()` on payTo/asset/mint/feePayer silently corrupts the
 * destination and funds are unrecoverable.
 */
const R1 = {
    id: "R1_SOLANA_ADDRESS_LOWERCASE",
    severity: SEVERITY.CRITICAL,
    invariant: "Payment Integrity (I1)",
    attack: "Lost funds (Solana base58 corruption)",
    mitigation: "Never lowercase base58; gate EVM-only normalization behind an SVM check",
    paper: "Solana money-safety (beyond P1/P2, EVM-centric)",
    message:
        "A payment address field is lowercased without a Solana/SVM guard. Solana base58 is case-sensitive; lowercasing payTo/asset/mint/feePayer corrupts the destination = lost funds.",
    scan(ctx) {
        const re =
            /\b(payTo|payto|asset|mint|feePayer|recipient|receiver)\b[^\n]*\.toLowerCase\s*\(/;
        const guard = /\b(svm|isSolana|solana|base58|caip|case[-_ ]?sensitive)\b/i;
        const out = [];
        for (let i = 0; i < ctx.lines.length; i++) {
            const ln = ctx.lines[i];
            if (re.test(ln) && !guard.test(ln)) {
                out.push(mk(this, i + 1, ln.trim().slice(0, 160)));
            }
        }
        return out;
    },
};

/**
 * R2 — No resource binding (Cross-resource substitution, "Pay a, Get b").
 * [P1 §4.2 I3] [P2 Attack II / M3]. The signature commits to <merchant, value,
 * nonce, expiry> but NOT to the resource id. If the server forwards to /verify
 * without asserting that the signed resource_id matches the requested path, a
 * payment for resource A unlocks resource B at the same price (100% success in
 * P1's experiments).
 */
const R2 = {
    id: "R2_RESOURCE_BINDING_MISSING",
    severity: SEVERITY.CRITICAL,
    invariant: "Context Binding (I3)",
    attack: "Cross-resource substitution (P2 Attack II)",
    mitigation: "M3: assert signed resource_id === requested path before grant",
    paper: "arXiv:2605.30998 §4.2 ; arXiv:2605.11781 §3.2/M3",
    message:
        "Payment is verified but never bound to the requested resource. A paid signature for one route can be replayed against another route of the same price.",
    scan(ctx) {
        const verifies = /\b(\/verify|verifyPayment|facilitator\.verify|verifyTypedPayment)\b/;
        const grants =
            /\b(res\.(json|send|end|sendFile)|grantPaidResponse|grantResource|serveResource|return\s+grant)\b/;
        const binding =
            /\b(resource[_]?[Ii]d|resourceId|intent\.resource|signed\.resource)\b[^\n]*(===|!==|==|!=|===?\s*req\.(path|url|originalUrl))/;
        if (!ctx.has(verifies) || !ctx.has(grants)) return [];
        if (ctx.has(binding)) return [];
        return [mk(this, firstLine(ctx.lines, verifies), "verify present, no resource_id == path assertion")];
    },
};

/**
 * R3 — No pre-grant idempotency (Replay / DGR=n).
 * [P1 §4.3 I4] [P2 Attack II / Theorem 8 / M3]. The on-chain nonce stops a
 * second SETTLEMENT, but not a second GRANT. Without an atomic claim of the
 * (pay_id, resource_id) pair before serving, one payment yields N HTTP grants
 * (P2 measured 248 grants for 1 payment on a live endpoint).
 */
const R3 = {
    id: "R3_PAYID_IDEMPOTENCY_MISSING",
    severity: SEVERITY.CRITICAL,
    invariant: "Authorization Uniqueness (I4)",
    attack: "Replay / probabilistic duplication (P2 Attack II)",
    mitigation: "M3: atomically claim (pay_id, resource_id) before grant (SETNX/lock)",
    paper: "arXiv:2605.30998 §4.3 ; arXiv:2605.11781 §3.2/Thm.8/M3",
    message:
        "No pre-grant idempotency claim found. On-chain nonce uniqueness does NOT prevent duplicate HTTP grants; a replayed X-PAYMENT can be served many times.",
    scan(ctx) {
        const verifies = /\b(\/verify|verifyPayment|facilitator\.verify|verifyTypedPayment)\b/;
        const grants =
            /\b(res\.(json|send|end|sendFile)|grantPaidResponse|grantResource|serveResource)\b/;
        const claim =
            /\b(claim\s*\(|SETNX|setnx|set[Nn]x|idempotenc|alreadyUsed|already_used|seen\.(has|add)|dedup|markUsed|consumeNonce|claims\.(claim|has))\b/;
        if (!ctx.has(verifies) || !ctx.has(grants)) return [];
        if (ctx.has(claim)) return [];
        return [mk(this, firstLine(ctx.lines, grants), "grant present, no atomic pay_id claim/dedup before serving")];
    },
};

/**
 * R4 — Verify without settle (Denial of settlement / free-riding).
 * [P1 §5.3 I1]. If the code verifies but never settles, the agent gets the data
 * and keeps its money. Verify confirms the user CAN pay; only settle MOVES funds.
 */
const R4 = {
    id: "R4_VERIFY_WITHOUT_SETTLE",
    severity: SEVERITY.HIGH,
    invariant: "Payment Integrity (I1)",
    attack: "Denial of settlement (P1 §5.3)",
    mitigation: "Always settle a verified payment before (or atomically with) delivery",
    paper: "arXiv:2605.30998 §5.3",
    message:
        "A /verify call exists with no matching /settle. Verification only checks ability to pay; without settlement the payment never moves on-chain (free service).",
    scan(ctx) {
        const verifies = /\b(\/verify|verifyPayment|facilitator\.verify|verifyTypedPayment)\b/;
        const settles = /\b(\/settle|settlePayment|facilitator\.settle|settle\s*\()\b/;
        if (ctx.has(verifies) && !ctx.has(settles)) {
            return [mk(this, firstLine(ctx.lines, verifies), "verify present, no settle call")];
        }
        return [];
    },
};

/**
 * R5 — Optimistic grant before settlement (Revert-grant, TOCTOU).
 * [P2 Attack I-A / Theorem 7 / M4]. Delivering the resource before settlement
 * finality lets a reorg/replacement invalidate the payment after delivery. HTTP
 * responses cannot be clawed back. Order must be verify -> settle -> deliver.
 */
const R5 = {
    id: "R5_OPTIMISTIC_GRANT_BEFORE_SETTLE",
    severity: SEVERITY.HIGH,
    invariant: "Payment Integrity (I1)",
    attack: "Revert-grant under optimistic execution (P2 Attack I-A)",
    mitigation: "M4: deliver only after settlement (or reserve / k-confirmations)",
    paper: "arXiv:2605.11781 §3.1.1/Thm.7/M4",
    message:
        "Resource appears to be delivered before settlement completes. A pre-finality grant can be reverted by a reorg/replacement while the HTTP response is already gone.",
    scan(ctx) {
        const settles = /\b(\/settle|settlePayment|facilitator\.settle|settle\s*\(|waitForFinality|waitForTransactionReceipt)\b/;
        const grants =
            /\b(res\.(json|send|end|sendFile)|grantPaidResponse|grantResource|serveResource)\b/;
        const gLine = firstLine(ctx.lines, grants);
        const sLine = firstLine(ctx.lines, settles);
        if (gLine && sLine && gLine < sLine) {
            return [mk(this, gLine, "grant at line " + gLine + " precedes settle at line " + sLine)];
        }
        return [];
    },
};

/**
 * R6 — Caller-unbound settlement (Settlement preemption).
 * [P2 Attack I-B / M2]. With EIP-3009 / Permit2, any observer of X-PAYMENT can
 * submit the transfer first if settle() does not bind msg.sender to the endorsed
 * facilitator. The payer is charged, the legit settlement reverts, no service.
 */
const R6 = {
    id: "R6_CALLER_UNBOUND_SETTLEMENT",
    severity: SEVERITY.HIGH,
    invariant: "Payment-Service Correspondence",
    attack: "Settlement preemption (P2 Attack I-B)",
    mitigation: "M2: bind settle() to the endorsed facilitator (msg.sender / witness.facilitator)",
    paper: "arXiv:2605.11781 §3.1.2/M2",
    message:
        "Permit2/EIP-3009 settlement without an explicit facilitator/caller binding. An observer can preempt the authorization and consume the nonce.",
    scan(ctx) {
        const permit = /\b(permit2|Permit2|transferWithAuthorization|ExactPermit2|settle\s*\()\b/;
        const bind = /\b(msg\.sender|witness\.facilitator|endorsedFacilitator|caller\s*==|require\([^\n]*facilitator)\b/;
        if (ctx.has(/\b(permit2|Permit2|transferWithAuthorization|ExactPermit2)\b/) && !ctx.has(bind)) {
            return [mk(this, firstLine(ctx.lines, permit), "permit/authorization settlement without caller binding")];
        }
        return [];
    },
};

/**
 * R7 — Multi-rail amount mismatch (cross-rail value drift).
 * [P1 §3.2 I2 Value Consistency]. When a 402 advertises several rails (e.g. Base
 * + Solana), every rail must charge the SAME dollar amount. Hardcoding divergent
 * atomic amounts lets a buyer pick the cheap rail (or signals inconsistent
 * pricing). Derive the second rail's amount from the first.
 */
const R7 = {
    id: "R7_MULTIRAIL_AMOUNT_MISMATCH",
    severity: SEVERITY.HIGH,
    invariant: "Value Consistency (I2)",
    attack: "Cross-rail value drift",
    mitigation: "Derive every rail's atomic amount from one source (parity by construction)",
    paper: "arXiv:2605.30998 §3.2 (I2)",
    message:
        "Multiple rails in the same accepts[] declare different atomic amounts. All rails must charge an identical value; derive them from a single base.",
    scan(ctx) {
        // Only inspect inside an accepts[...] array literal to avoid cross-route noise.
        const m = ctx.text.match(/accepts\s*[:=]\s*\[([\s\S]*?)\]/);
        if (!m) return [];
        const block = m[1];
        const amounts = [...block.matchAll(/\b(?:maxAmountRequired|amount)\s*:\s*["'](\d+)["']/g)].map(
            (x) => x[1],
        );
        const distinct = [...new Set(amounts)];
        if (distinct.length >= 2) {
            const line = firstLine(ctx.lines, /accepts\s*[:=]\s*\[/);
            return [mk(this, line, "accepts[] declares amounts: " + distinct.join(", "))];
        }
        return [];
    },
};

/**
 * R8 — Paid response cacheable (Cache leakage).
 * [P2 Attack III / M5]. A paid response without Cache-Control: no-store/private
 * can be cached by a CDN/proxy and replayed to unpaid clients (P2 measured 100%
 * leak through nginx proxy_cache).
 */
const R8 = {
    id: "R8_PAID_RESPONSE_CACHEABLE",
    severity: SEVERITY.MEDIUM,
    invariant: "Payment-Service Correspondence",
    attack: "Cache leakage (P2 Attack III)",
    mitigation: "M5: set Cache-Control: no-store, private on paid responses",
    paper: "arXiv:2605.11781 §3.3/M5",
    message:
        "Paid handler does not set Cache-Control: no-store/private. A shared cache or CDN can serve the paid artifact to unpaid clients.",
    scan(ctx) {
        const paid = /\b(\/settle|settlePayment|facilitator\.settle|grantPaidResponse|x402|X-PAYMENT|x-payment)\b/;
        const noStore = /cache-control[^\n]*(no-store|private)/i;
        if (ctx.has(paid) && !ctx.has(noStore)) {
            return [mk(this, firstLine(ctx.lines, paid), "paid path with no no-store/private Cache-Control")];
        }
        return [];
    },
};

/**
 * R9 — No freshness window (stale authorization).
 * [P1/P2 M1]. Without an expiry / maxTimeoutSeconds / validBefore window, a
 * captured payload stays replayable far longer than necessary.
 */
const R9 = {
    id: "R9_FRESHNESS_WINDOW_MISSING",
    severity: SEVERITY.MEDIUM,
    invariant: "Replay Resistance",
    attack: "Stale-authorization replay",
    mitigation: "M1: enforce a bounded freshness window (maxTimeoutSeconds/expiry/validBefore)",
    paper: "arXiv:2605.11781 M1",
    message:
        "No freshness/expiry window found (maxTimeoutSeconds / expiry / validBefore). Bound the validity window to shrink the replay surface.",
    scan(ctx) {
        const paid = /\b(\/verify|verifyPayment|facilitator\.verify|x402)\b/;
        const fresh = /\b(maxTimeoutSeconds|expiry|expiresAt|validBefore|freshness|timestampWindow)\b/;
        if (ctx.has(paid) && !ctx.has(fresh)) {
            return [mk(this, firstLine(ctx.lines, paid), "no freshness/expiry window enforced")];
        }
        return [];
    },
};

/**
 * R10 — Non-canonical replay key (hashing raw header bytes).
 * [P1/P2 M1]. Deduplicating on raw header bytes (instead of a canonical pay_id)
 * lets two semantically-equal payloads (different JSON whitespace/ordering) slip
 * past the replay check.
 */
const R10 = {
    id: "R10_NONCANONICAL_REPLAY_KEY",
    severity: SEVERITY.LOW,
    invariant: "Replay Resistance",
    attack: "Serialization-variant replay",
    mitigation: "M1: key idempotency on a canonical pay_id, not raw header bytes",
    paper: "arXiv:2605.11781 §3.2/M1",
    message:
        "Replay/idempotency key appears to hash raw header bytes. Two semantically-identical payloads with different serialization will look distinct; key on a canonical pay_id.",
    scan(ctx) {
        const re = /createHash\([^)]*\)[\s\S]{0,80}?\.update\([^)]*(header|raw|x-?payment)/i;
        if (ctx.has(re)) {
            return [mk(this, firstLine(ctx.lines, /createHash\(/), "hashing raw header bytes for a key")];
        }
        return [];
    },
};

export const RULES = Object.freeze([R1, R2, R3, R4, R5, R6, R7, R8, R9, R10]);

/**
 * Run all rules against source `text`. Pure + deterministic.
 * @returns {{findings: object[], verdict: "GO"|"NO-GO", counts: object}}
 */
export function lintSource(text) {
    const src = typeof text === "string" ? text : "";
    const lines = src.split(/\r?\n/);
    const ctx = {
        text: src,
        lines,
        has: (re) => re.test(src),
        firstLine: (re) => firstLine(lines, re),
        allLines: (re) => allLines(lines, re),
    };
    const findings = [];
    for (const rule of RULES) {
        for (const f of rule.scan(ctx)) findings.push(f);
    }
    // Deterministic order: by line then rule id.
    findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const f of findings) counts[f.severity]++;
    const blocking = findings.some((f) => BLOCKING.includes(f.severity));
    return { findings, verdict: blocking ? "NO-GO" : "GO", counts };
}
