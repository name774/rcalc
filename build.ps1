$ErrorActionPreference = 'Stop'
$destination = Join-Path $PSScriptRoot 'dist'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
foreach ($file in @('index.html', 'manifest.webmanifest', 'pwa.js', 'sw.js', '_headers')) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $destination -Force
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'icons') -Destination $destination -Recurse -Force
Write-Output 'Ready: dist/'
