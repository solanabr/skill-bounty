#!/usr/bin/env node
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const LIQUID_CURRENCIES = new Set(["USD", "USDC", "USDG", "USDT", "SOL", "EUR", "GBP"]);
const HARD_STOP_KEYS = [
  "requires_private_key",
  "requires_seed_phrase",
  "requires_hidden_prompt",
  "requires_system_context",
  "unauthorized_security_testing",
  "pay_to_work",
  "gift_card_payout",
  "illiquid_points",
];

function readManifest(path) {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function evaluate(manifest) {
  const findings = [];
  let score = 70;

  const payout = manifest.payout || {};
  const submission = manifest.submission || {};
  const competition = manifest.competition || {};
  const blockers = manifest.blockers || {};
  const evidence = manifest.evidence || {};

  for (const key of HARD_STOP_KEYS) {
    if (blockers[key]) {
      score -= 100;
      findings.push({ severity: "blocker", code: key, message: `Hard stop: ${key}` });
    }
  }

  if (!manifest.title || !manifest.official_url) {
    score -= 20;
    findings.push({ severity: "error", code: "missing_identity", message: "Missing title or official_url." });
  }

  if (!payout.amount || payout.amount <= 0) {
    score -= 40;
    findings.push({ severity: "error", code: "missing_amount", message: "Missing positive payout amount." });
  }

  if (!LIQUID_CURRENCIES.has(String(payout.currency || "").toUpperCase())) {
    score -= 40;
    findings.push({ severity: "error", code: "illiquid_currency", message: "Payout currency is not a known liquid rail." });
  } else {
    score += 10;
  }

  if (evidence.official_listing || evidence.platform_bot || evidence.maintainer_confirmed) {
    score += 15;
  } else {
    score -= 40;
    findings.push({ severity: "error", code: "weak_payout_evidence", message: "No official payout evidence recorded." });
  }

  if (submission.route === "github_pr" || submission.route === "repo_pr") {
    score += 10;
  }

  if (submission.manual_upload_required || submission.account_required || submission.kyc_required) {
    score -= 20;
    findings.push({ severity: "warn", code: "manual_blocker", message: "Manual account/upload/KYC step remains." });
  }

  if (competition.direct_duplicate_prs && competition.direct_duplicate_prs > 0) {
    score -= 25;
    findings.push({ severity: "warn", code: "duplicate_prs", message: "Existing direct duplicate PRs found." });
  } else {
    score += 10;
  }

  if (competition.submission_count && competition.submission_count > 100) {
    score -= 10;
    findings.push({ severity: "info", code: "crowded_pool", message: "Prize pool is crowded; quality must differentiate." });
  }

  if (manifest.acceptance_criteria && asArray(manifest.acceptance_criteria).length > 0) {
    score += 5;
  }

  score = Math.max(0, Math.min(100, score));

  const hasBlocker = findings.some((item) => item.severity === "blocker");
  const hasError = findings.some((item) => item.severity === "error");
  const hasManual = findings.some((item) => item.code === "manual_blocker");

  let status = "GO";
  if (hasBlocker || score < 45 || hasError) {
    status = "NO_GO";
  } else if (hasManual || score < 80) {
    status = "PARK";
  }

  return {
    status,
    score,
    summary: summarize(status, payout),
    findings,
  };
}

function summarize(status, payout) {
  const amount = payout.amount ? `${payout.amount} ${payout.currency || ""}`.trim() : "unknown reward";
  if (status === "GO") return `Buildable bounty with verified payout evidence (${amount}).`;
  if (status === "PARK") return `Real opportunity, but blocker remains before final submission (${amount}).`;
  return `Do not work this opportunity until blockers are resolved (${amount}).`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const path = process.argv[2];
  if (!path) {
    console.error("usage: node scripts/check-bounty.mjs <manifest.json>");
    process.exit(2);
  }
  console.log(JSON.stringify(evaluate(readManifest(path)), null, 2));
}
