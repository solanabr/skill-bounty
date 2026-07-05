#!/usr/bin/env node
import { readFileSync } from 'node:fs'

const file = process.argv[2]
if (!file) {
  console.error('usage: node scripts/triage-listing.mjs <listing.json>')
  process.exit(2)
}

const listing = JSON.parse(readFileSync(file, 'utf8'))
const now = new Date(process.env.NOW_ISO || new Date().toISOString())

function deadlineState(value) {
  if (!value) return { expired: false, reason: 'no deadline supplied' }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return { expired: true, reason: 'invalid deadline' }
  return d < now
    ? { expired: true, reason: `deadline passed at ${d.toISOString()}` }
    : { expired: false, reason: `deadline open until ${d.toISOString()}` }
}

function decide(x) {
  const deadline = deadlineState(x.deadline)
  if (deadline.expired) return { decision: 'skip', reason: deadline.reason }
  if (x.isWinnersAnnounced) return { decision: 'skip', reason: 'winners already announced' }
  if (x.region && !['Global', ''].includes(x.region) && !x.userRegionConfirmed) {
    return { decision: 'ask-user', reason: `region is ${x.region}; user eligibility not confirmed` }
  }
  if (x.agentAccess === 'HUMAN_ONLY') {
    return { decision: 'human-submit', reason: 'listing requires human account submission' }
  }
  if (Array.isArray(x.requiredDeliverables) && x.requiredDeliverables.some((d) => /video|demo|repo|deck/i.test(d))) {
    return { decision: 'build-first', reason: 'requires a real artifact before submission' }
  }
  if (x.agentAccess === 'AGENT_ALLOWED' || x.agentAccess === 'AGENT_ONLY') {
    return { decision: 'agent-submit', reason: 'agent submission channel allowed' }
  }
  return { decision: 'ask-user', reason: 'submission channel unclear' }
}

const result = {
  title: listing.title,
  slug: listing.slug,
  sponsor: listing.sponsor?.name || listing.sponsor,
  deadline: listing.deadline,
  region: listing.region,
  agentAccess: listing.agentAccess,
  ...decide(listing),
}

console.log(JSON.stringify(result, null, 2))
