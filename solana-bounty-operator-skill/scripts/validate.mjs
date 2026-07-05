#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const required = [
  'README.md',
  'skill/SKILL.md',
  'skill/sources.md',
  'skill/submission-safety.md',
  'scripts/triage-listing.mjs',
  'examples/superteam-listing.example.json',
]

for (const file of required) {
  if (!existsSync(file)) throw new Error(`missing required file: ${file}`)
}

const out = execFileSync(
  process.execPath,
  ['scripts/triage-listing.mjs', 'examples/superteam-listing.example.json'],
  { encoding: 'utf8' },
)
const triage = JSON.parse(out)
if (triage.decision !== 'agent-submit') {
  throw new Error(`expected agent-submit, got ${triage.decision}`)
}

const skill = readFileSync('skill/SKILL.md', 'utf8')
for (const phrase of ['Hard Stops', 'Superteam Notes', 'GitHub Bounty Notes']) {
  if (!skill.includes(phrase)) throw new Error(`SKILL.md missing section: ${phrase}`)
}

console.log('solana-bounty-operator-skill validation passed')
