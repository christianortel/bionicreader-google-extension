$ErrorActionPreference = "Stop"
node (Join-Path $PSScriptRoot "../../tooling/package.mjs")
if ($LASTEXITCODE -ne 0) { throw "Packaging failed." }
