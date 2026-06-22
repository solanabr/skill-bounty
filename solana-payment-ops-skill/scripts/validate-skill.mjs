import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const requiredFiles = [
  "README.md",
  "CLAUDE.md",
  "LICENSE",
  "install.sh",
  "install-custom.sh",
  "skill/SKILL.md",
  "skill/architecture.md",
  "skill/stablecoin-payments.md",
  "skill/reconciliation.md",
  "skill/refunds-disputes.md",
  "skill/monitoring-runbooks.md",
  "skill/security-compliance.md",
  "skill/testing.md",
  "skill/resources.md",
  "agents/payment-ops-architect.md",
  "agents/reconciliation-analyst.md",
  "agents/incident-commander.md",
  "commands/design-payment-flow.md",
  "commands/reconcile-payments.md",
  "commands/launch-check.md"
];

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

for (const file of requiredFiles) {
  if (!fs.existsSync(path.join(root, file))) {
    fail(`missing ${file}`);
  }
}

const skill = read("skill/SKILL.md");
if (!skill.startsWith("---\n")) {
  fail("skill/SKILL.md missing YAML frontmatter");
}

const frontmatter = skill.match(/^---\n([\s\S]*?)\n---/);
if (!frontmatter) {
  fail("skill/SKILL.md has invalid frontmatter fence");
} else {
  if (!/^name:\s*solana-payment-ops$/m.test(frontmatter[1])) {
    fail("skill/SKILL.md frontmatter name must be solana-payment-ops");
  }
  if (!/^description:\s+.+/m.test(frontmatter[1])) {
    fail("skill/SKILL.md frontmatter needs a description");
  }
}

const markdownFiles = requiredFiles.filter((file) => file.endsWith(".md"));
const linkPattern = /\[[^\]]+\]\(([^)]+)\)/g;
for (const file of markdownFiles) {
  const content = read(file);
  const dir = path.dirname(path.join(root, file));
  for (const match of content.matchAll(linkPattern)) {
    const target = match[1];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const normalized = target.split("#")[0];
    if (!normalized) continue;
    const resolved = path.resolve(dir, normalized);
    if (!resolved.startsWith(root) || !fs.existsSync(resolved)) {
      fail(`${file} has broken local link: ${target}`);
    }
  }
}

const readme = read("README.md");
for (const phrase of ["Installation", "Validation", "Bounty Fit"]) {
  if (!readme.includes(phrase)) {
    fail(`README.md missing section containing ${phrase}`);
  }
}

if (process.exitCode) {
  process.exit(process.exitCode);
}

console.log("PASS: solana-payment-ops-skill structure is valid");
