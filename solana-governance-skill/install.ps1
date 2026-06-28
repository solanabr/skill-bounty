<#
.SYNOPSIS
  solana-governance-skill installer (Windows / PowerShell).
.DESCRIPTION
  Installs the skill into a Claude Code / Codex .claude tree.
.PARAMETER Project
  Install into ./.claude (current project scope) instead of ~/.claude.
.PARAMETER Path
  Install into <Path>/.claude.
.PARAMETER Yes
  Non-interactive (assume yes).
.EXAMPLE
  ./install.ps1
.EXAMPLE
  ./install.ps1 -Project
.EXAMPLE
  ./install.ps1 -Path C:\work\my-dao
#>
[CmdletBinding()]
param(
  [switch]$Project,
  [string]$Path,
  [switch]$Yes
)

$ErrorActionPreference = 'Stop'
$SkillName = 'solana-governance'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ''
Write-Host '  ============================================='
Write-Host '       solana-governance-skill installer'
Write-Host '    SPL Governance / Realms for coding agents'
Write-Host '  ============================================='
Write-Host ''

# Resolve install root
if ($Path)        { $ClaudeDir = Join-Path (Resolve-Path $Path) '.claude' }
elseif ($Project) { $ClaudeDir = Join-Path (Get-Location) '.claude' }
else              { $ClaudeDir = Join-Path $HOME '.claude' }

Write-Host "  Install target: $ClaudeDir"
if (-not $Yes) {
  $reply = Read-Host '  Proceed? [y/N]'
  if ($reply -notmatch '^(y|yes)$') { Write-Host '  Aborted.'; return }
}

# Validate source
$entry = Join-Path $ScriptDir 'skill/SKILL.md'
if (-not (Test-Path $entry)) {
  throw "skill/SKILL.md not found at $entry. Run from the repo root."
}

foreach ($d in @("skills/$SkillName", 'agents', 'commands', 'rules')) {
  New-Item -ItemType Directory -Force -Path (Join-Path $ClaudeDir $d) | Out-Null
}

# Copy skill content
Copy-Item -Recurse -Force -Path (Join-Path $ScriptDir 'skill/*') -Destination (Join-Path $ClaudeDir "skills/$SkillName")
Write-Host "  [ok] skill/        -> skills/$SkillName/"

function Copy-Dir($src, $dest, $label) {
  if ((Test-Path $src) -and (Get-ChildItem -Path $src -Force | Select-Object -First 1)) {
    Copy-Item -Recurse -Force -Path (Join-Path $src '*') -Destination $dest
    Write-Host "  [ok] $label/"
  }
}
Copy-Dir (Join-Path $ScriptDir 'agents')   (Join-Path $ClaudeDir 'agents')   'agents'
Copy-Dir (Join-Path $ScriptDir 'commands') (Join-Path $ClaudeDir 'commands') 'commands'
Copy-Dir (Join-Path $ScriptDir 'rules')    (Join-Path $ClaudeDir 'rules')    'rules'

Write-Host ''
Write-Host '  Installed. Try one of these prompts in Claude Code:'
Write-Host '    - "Draft a proposal to transfer 500 USDC from our DAO treasury"'
Write-Host '    - "Explain what proposal <ADDRESS> actually does and flag any risks"'
Write-Host '    - "Set up a devnet realm so I can test our governance end to end"'
Write-Host ''
Write-Host "  Routing entry point: skills/$SkillName/SKILL.md"
Write-Host ''
