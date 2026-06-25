const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const INVESTOR_REQUIRED = [
  'name', 'stage', 'sector', 'check_size', 'location', 'portfolio_themes',
  'preferred_business_model', 'website', 'investment_thesis', 'solana_focus',
  'last_verified', 'source_url',
];
const GRANT_REQUIRED = [
  'name', 'type', 'category', 'stage', 'amount_range', 'deadline', 'url',
  'eligibility', 'ecosystem_fit', 'application_notes',
];

function validateRecord(record, required, name, errors) {
  for (const field of required) {
    if (!(field in record)) errors.push(`${name}: missing field '${field}'`);
  }
}

const errors = [];
const investors = JSON.parse(fs.readFileSync(path.join(ROOT, 'investors', 'investors.json'), 'utf8'));
const grants = JSON.parse(fs.readFileSync(path.join(ROOT, 'grants', 'grants.json'), 'utf8'));

if (investors.length < 100) errors.push(`investors.json has ${investors.length} records, need 100+`);
if (grants.length < 100) errors.push(`grants.json has ${grants.length} records, need 100+`);

investors.forEach((r, i) => validateRecord(r, INVESTOR_REQUIRED, `investor[${i}]`, errors));
grants.forEach((r, i) => validateRecord(r, GRANT_REQUIRED, `grant[${i}]`, errors));

if (errors.length) {
  errors.slice(0, 20).forEach(e => console.error('ERROR:', e));
  process.exit(1);
}
console.log(`OK: ${investors.length} investors, ${grants.length} grants validated`);
