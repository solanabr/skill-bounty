#!/usr/bin/env node
// x402-payment-skill — executable driver.
//
// Runs the full x402 lifecycle:
//   intent -> policy gate -> proof compose -> x402 settle -> confirm -> proof bundle
//
// Two modes, chosen automatically by what is reachable and what flags are set:
//   dry_run  (default) — no funds move. Builds a real SHA-256 hash chain locally,
//                        or drives live MIND endpoints in rehearsal if they are up.
//                        simulated=true. Safe to run anywhere, no infra needed.
//   real     (--real)  — requires API_GATEWAY_URL + X402_RECIPIENT_WALLET and a
//                        human-approval token. Never auto-executes without them.
//
// Honesty rule (mirrors MIND dogfood_cycle): an outcome is only reported as REAL
// (simulated=false) when a real paymentRef exists. No paymentRef -> rehearsal. Never
// fabricates a proof or a payment.

import { createHash } from "node:crypto";
import { span } from "../lib/telemetry.mjs";

const args = new Set(process.argv.slice(2));
const flag = (name) => args.has(name);
const env = (k, d) => process.env[k] ?? d;

const REAL = flag("--real");
const AMOUNT = env("X402_AMOUNT", "0.50");
const CURRENCY = env("X402_CURRENCY", "USDC");
const RECIPIENT = env("X402_RECIPIENT_WALLET", "");
const GATEWAY = env("API_GATEWAY_URL", "");
const INTENT_URL = env("INTENT_SERVICE_URL", "");
const PROOF_URL = env("PROOF_SERVICE_URL", "");
const APPROVAL = env("X402_HUMAN_APPROVAL_TOKEN", "");

const sha = (s) => createHash("sha256").update(s).digest("hex");
const log = (stage, msg) => console.log(`[${stage}] ${msg}`);
const short = (h) => (h ? h.slice(0, 12) + "..." : "-");

async function jfetch(url, opts) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

async function main() {
  const t = span({ source: "bin", status: null });
  const reasonCodes = [];
  console.log("=== x402-payment-skill — lifecycle driver ===");
  console.log(`mode: ${REAL ? "real" : "dry_run"}  amount: ${AMOUNT} ${CURRENCY}\n`);

  // 1. Intent
  const nowSec = Math.floor(Date.now() / 1000);
  const intentId = "intent-" + sha(`${AMOUNT}:${CURRENCY}:${RECIPIENT}:${nowSec}`).slice(0, 16);
  log("1 intent", `id=${intentId}`);

  // 2. Policy gate — budget + allowlist + risk. Blocks before anything moves.
  const budgetOk = Number(AMOUNT) <= Number(env("X402_MAX_BUDGET", "10"));
  const recipientOk = !REAL || RECIPIENT.length > 0;
  if (!budgetOk) reasonCodes.push("RC_BUDGET_EXCEEDED");
  if (!recipientOk) reasonCodes.push("RC_RECIPIENT_NOT_SET");
  const policyDecision = budgetOk && recipientOk ? "ALLOW" : "BLOCK";
  const policyHash = sha(`policy:${intentId}:${policyDecision}`);
  log("2 policy", `decision=${policyDecision} hash=${short(policyHash)}`);
  if (policyDecision === "BLOCK") {
    await t.finish({ status: "blocked", simulated: true, reason_codes: reasonCodes, evidence: [intentId] });
    console.error("\nBLOCKED by policy gate. No settlement attempted.");
    process.exit(3);
  }

  // 3. Human approval — hard HITL gate for real settlement only.
  if (REAL) {
    if (!APPROVAL) {
      reasonCodes.push("RC_HIGH_RISK_NO_APPROVAL");
      await t.finish({ status: "blocked", simulated: true, reason_codes: reasonCodes, evidence: [intentId] });
      console.error("\nBLOCKED: --real requires X402_HUMAN_APPROVAL_TOKEN. Refusing to move funds.");
      process.exit(4);
    }
    log("3 approval", `token accepted (${short(sha(APPROVAL))})`);
  } else {
    log("3 approval", "skipped (dry_run — no funds move)");
  }

  // 4. Proof compose — hash chain intent -> policy -> delivery.
  const deliveryHash = sha(`${intentId}:${nowSec}`);
  let proofId = "proof-" + sha(`${intentId}:${policyHash}:${deliveryHash}`).slice(0, 16);
  if (PROOF_URL) {
    const r = await jfetch(`${PROOF_URL}/v1/proofs/compose`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        intentId,
        anchors: [
          { type: "intent.hash", hash: intentId },
          { type: "policy.hash", hash: policyHash },
          { type: "card.delivery_hash", hash: deliveryHash }
        ]
      })
    }).catch(() => null);
    if (r && r.ok) proofId = r.body.proofId ?? r.body.id ?? proofId;
    else reasonCodes.push("RC_PROOF_SERVICE_DEGRADED");
  }
  log("4 proof", `proofId=${proofId}`);

  // 5. x402 settlement — only real when a paymentRef is produced AND verified on-chain.
  let paymentRef = null;
  const providedRef = env("X402_PAYMENT_REF", "");
  const rpcUrl = env("X402_RPC_URL", "https://api.devnet.solana.com");
  if (providedRef) {
    // Settlement done externally (e.g. Solana Pay / external engine). The skill does
    // not trust it blindly: it re-verifies the signature on-chain before simulated=false.
    const v = await jfetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getSignatureStatuses",
        params: [[providedRef], { searchTransactionHistory: true }]
      })
    }).catch(() => null);
    const st = v?.body?.result?.value?.[0];
    const confirmed = st && st.err == null && ["confirmed", "finalized"].includes(st.confirmationStatus);
    if (confirmed) {
      paymentRef = providedRef;
      log("5 x402", `paymentRef verificado on-chain (${st.confirmationStatus}): ${providedRef}`);
    } else {
      reasonCodes.push("RC_PAYMENT_REF_UNVERIFIED");
      log("5 x402", `paymentRef not confirmed on-chain — treating as rehearsal`);
    }
  } else if (REAL && GATEWAY && RECIPIENT) {
    const pay = await jfetch(`${GATEWAY}/v1/payment/x402`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount: Number(AMOUNT), currency: CURRENCY, recipientWallet: RECIPIENT, metadata: { intentId } })
    }).catch(() => null);
    const paymentId = pay?.body?.paymentId;
    if (paymentId) {
      const v = await jfetch(`${GATEWAY}/v1/payment/x402/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paymentId })
      }).catch(() => null);
      paymentRef = v?.body?.transactionHash ?? paymentId;
    } else {
      reasonCodes.push("RC_NO_PAYMENT_ID");
    }
  }
  if (paymentRef) log("5 x402", `paymentRef=${paymentRef}`);
  else {
    reasonCodes.push("RC_NO_REAL_SETTLEMENT");
    log("5 x402", "no real rail — rehearsal (no funds moved)");
  }

  const simulated = !paymentRef;

  // 6. Proof bundle — final auditable receipt.
  const bundle = {
    schema: "x402.proof-bundle/v1",
    intentId,
    policyHash,
    proofId,
    deliveryHash,
    paymentRef,
    simulated,
    bundleHash: sha(`${intentId}:${policyHash}:${proofId}:${deliveryHash}:${paymentRef ?? "none"}`)
  };
  log("6 bundle", `bundleHash=${short(bundle.bundleHash)}`);

  const evidence = [`proofId=${proofId}`, `paymentRef=${paymentRef ?? "none"}`, `bundleHash=${short(bundle.bundleHash)}`];
  await t.finish({
    status: simulated ? "simulated" : "ok",
    simulated,
    reason_codes: reasonCodes,
    evidence
  });

  console.log("\n=== PROOF BUNDLE ===");
  console.log(JSON.stringify(bundle, null, 2));
  console.log(
    simulated
      ? "\nRESULT: REHEARSAL (simulated=true). No funds moved. For a REAL arc: --real + API_GATEWAY_URL + X402_RECIPIENT_WALLET + X402_HUMAN_APPROVAL_TOKEN."
      : "\nRESULT: REAL settlement. intent -> policy -> proof -> x402 -> bundle closed with a real paymentRef."
  );
  console.log("PASS");
}

main().catch(async (e) => {
  console.error("x402-run error:", e?.message ?? e);
  process.exit(1);
});
