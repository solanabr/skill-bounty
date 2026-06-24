const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

const required = [
  "README.md",
  "SUBMISSION.md",
  "LICENSE",
  "install.sh",
  "install-custom.sh",
  "skill/SKILL.md",
  "skill/evidence-checklist.md",
  "skill/transaction-logs.md",
  "skill/anchor-errors.md",
  "skill/compute-and-fees.md",
  "skill/token-accounts.md",
  "skill/idl-and-client-mismatch.md",
  "skill/native-programs.md",
  "skill/resources.md",
  "agents/solana-tx-debugger.md",
  "agents/anchor-error-analyst.md",
  "agents/rpc-transaction-investigator.md",
  "commands/diagnose-transaction.md",
  "commands/triage-anchor-error.md",
  "rules/solana-debugging-safety.md",
  "examples/anchor-constraint-seeds.md",
  "examples/compute-unit-exceeded.md",
  "examples/token-owner-mismatch.md",
];

const failures = [];

for (const rel of required) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    failures.push(`missing ${rel}`);
    continue;
  }
  if (fs.statSync(abs).isFile()) {
    const text = fs.readFileSync(abs, "utf8");
    if (!text.trim()) failures.push(`empty ${rel}`);
  }
}

const skill = fs.readFileSync(path.join(root, "skill", "SKILL.md"), "utf8");
for (const link of [
  "evidence-checklist.md",
  "anchor-errors.md",
  "transaction-logs.md",
  "compute-and-fees.md",
  "token-accounts.md",
  "native-programs.md",
  "idl-and-client-mismatch.md",
]) {
  if (!skill.includes(link)) failures.push(`SKILL.md does not route to ${link}`);
}

if (failures.length) {
  console.error("Structure validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Structure validation passed.");
