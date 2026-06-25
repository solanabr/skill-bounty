$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $repo "solana-incident-response\scripts\generate_incident_brief.py"
$enrichScript = Join-Path $repo "solana-incident-response\scripts\rpc_enrich_incident.py"
$facts = Join-Path $repo "examples\active-exploit.json"
$fixture = Join-Path $repo "examples\rpc-fixture.json"
$enrichmentOut = Join-Path $repo "examples\active-exploit-enrichment.json"
$out = Join-Path $repo "examples\active-exploit-brief.json"

python $enrichScript $facts --fixture $fixture --signature-limit 2 --out $enrichmentOut
python $script $facts --enrichment $enrichmentOut --out $out
$brief = Get-Content -Raw $out | ConvertFrom-Json

if ($brief.severity -ne "critical") {
  throw "Expected severity critical, got $($brief.severity)"
}

if ($brief.missing_fields.Count -ne 0) {
  throw "Expected no missing fields, got $($brief.missing_fields -join ', ')"
}

if ($brief.chain_enrichment.accounts.Count -ne 1) {
  throw "Expected one enriched account, got $($brief.chain_enrichment.accounts.Count)"
}

if ($brief.chain_enrichment.transactions.Count -ne 1) {
  throw "Expected one enriched transaction, got $($brief.chain_enrichment.transactions.Count)"
}

Write-Output "smoke test passed"
