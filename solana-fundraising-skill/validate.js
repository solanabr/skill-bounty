#!/usr/bin/env node
/** Cross-platform validation (Node fallback for Windows dev). */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname);
let errors = 0;

function fail(msg) { console.error('FAIL:', msg); errors++; }
function ok(msg) { console.log('OK:', msg); }

function readFrontmatter(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.startsWith('---')) return null;
  const end = text.indexOf('---', 3);
  return end > 0 ? text.slice(3, end) : null;
}

function hasField(fm, field) {
  return fm && new RegExp(`^${field}:`, 'm').test(fm);
}

console.log('▸ Checking agents...');
for (const f of fs.readdirSync(path.join(ROOT, 'agents')).filter(f => f.endsWith('.md'))) {
  const fm = readFrontmatter(path.join(ROOT, 'agents', f));
  for (const field of ['name', 'description', 'model']) {
    if (!hasField(fm, field)) fail(`${f}: missing ${field}`);
  }
}

console.log('▸ Checking commands...');
for (const f of fs.readdirSync(path.join(ROOT, 'commands')).filter(f => f.endsWith('.md'))) {
  const fm = readFrontmatter(path.join(ROOT, 'commands', f));
  if (!hasField(fm, 'description')) fail(`${f}: missing description`);
}

console.log('▸ Checking SKILL.md files...');
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name === 'SKILL.md') {
      const fm = readFrontmatter(p);
      for (const field of ['name', 'description']) {
        if (!hasField(fm, field)) fail(`${p}: missing ${field}`);
      }
    }
  }
}
walk(path.join(ROOT, 'skill'));

console.log('▸ Validating JSON data...');
require('./tests/validate_data.js');

if (errors) {
  console.error(`\nValidation failed with ${errors} error(s).`);
  process.exit(1);
}
ok('All validation checks passed (run Python tests separately with: python -m unittest discover -s tests)');
