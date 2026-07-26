param(
  [string]$Version = "0.1.0-beta",
  [string]$OutDir
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
if (-not $OutDir) {
  $OutDir = Join-Path $repoRoot "dist\consulting-slide-pro-v$Version"
}

& node (Join-Path $PSScriptRoot "build-skill-package.mjs") `
  --version $Version `
  --outdir $OutDir
if ($LASTEXITCODE -ne 0) {
  throw "Skill package generation failed with exit code $LASTEXITCODE"
}

$packageRoot = Join-Path $OutDir "consulting-slide-pro"
$zipPath = Join-Path $OutDir "consulting-slide-pro-v$Version.zip"
if (Test-Path -LiteralPath $zipPath) {
  throw "ZIP output already exists: $zipPath"
}

Compress-Archive -LiteralPath $packageRoot -DestinationPath $zipPath -CompressionLevel Optimal

$hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
$hashPath = "$zipPath.sha256"
"$hash  $(Split-Path -Leaf $zipPath)" | Set-Content -LiteralPath $hashPath -Encoding ascii

[PSCustomObject]@{
  passed = $true
  version = $Version
  package = $packageRoot
  zip = $zipPath
  sha256 = $hash
  hashFile = $hashPath
} | ConvertTo-Json -Depth 4
