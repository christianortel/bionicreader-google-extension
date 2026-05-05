$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$manifestPath = Join-Path $root "manifest.json"
$manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
$version = $manifest.version
$zipPath = Join-Path $dist "anchorread-$version.zip"

if (!(Test-Path $dist)) {
  New-Item -ItemType Directory -Path $dist | Out-Null
}

if (Test-Path $zipPath) {
  Remove-Item -LiteralPath $zipPath
}

$items = @(
  Join-Path $root "manifest.json"
  Join-Path $root "README.md"
  Join-Path $root "PRIVACY.md"
  Join-Path $root "assets"
  Join-Path $root "src"
)

Compress-Archive -Path $items -DestinationPath $zipPath -CompressionLevel Optimal
Write-Output "Created $zipPath"
