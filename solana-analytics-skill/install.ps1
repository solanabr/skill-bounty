# install.ps1 — install the solana-analytics skill on Windows (PowerShell).
# Usage: .\install.ps1 [-Yes] [-Project <dir>] [-Name <name>]
param(
    [switch]$Yes,
    [string]$Project = "",
    [string]$Name = "solana-analytics"
)
$ErrorActionPreference = "Stop"

$src = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($Project -ne "") {
    $dest = Join-Path $Project ".claude\skills\$Name"
} else {
    $dest = Join-Path $HOME ".claude\skills\$Name"
}

Write-Host "solana-analytics-skill installer" -ForegroundColor Blue
Write-Host "  source: $src"
Write-Host "  target: $dest"

if (-not $Yes) {
    $reply = Read-Host "Proceed? [y/N]"
    if ($reply -notmatch '^[Yy]') { Write-Host "Aborted."; exit 0 }
}

if (Test-Path $dest) {
    $backup = "$dest.bak.$(Get-Date -Format yyyyMMddHHmmss)"
    Write-Host "Existing install found - backing up to $backup" -ForegroundColor Yellow
    Move-Item $dest $backup
}

New-Item -ItemType Directory -Force -Path $dest | Out-Null
$items = @("SKILL.md","CLAUDE.md","README.md","LICENSE",".mcp.json","references","assets","scripts","agents","commands","rules")
foreach ($item in $items) {
    $path = Join-Path $src $item
    if (Test-Path $path) { Copy-Item $path -Destination $dest -Recurse -Force }
}

Write-Host "Installed to $dest" -ForegroundColor Green
Write-Host "Set DUNE_API_KEY (and HELIUS_API_KEY) to enable live query execution."
