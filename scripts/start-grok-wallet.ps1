$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$nodePath = Get-Command node -ErrorAction SilentlyContinue
$tunnelPath = Get-Command cloudflared -ErrorAction SilentlyContinue

if (-not $nodePath) { throw 'Install Node.js 20 or newer, then run this script again.' }
if (-not $tunnelPath) { throw 'Install Cloudflare Tunnel with winget install --id Cloudflare.cloudflared, then run this script again.' }
if (-not (Test-Path (Join-Path $repoRoot '.env'))) { throw 'Run npm run setup first to create a private connector token.' }
if (-not (Test-Path (Join-Path $repoRoot 'node_modules'))) { throw 'Run npm install from the repository directory first.' }
if (-not (Test-Path (Join-Path $repoRoot 'wallet\wallet-bridge\node_modules'))) { throw 'Run npm ci in wallet\wallet-bridge first.' }

$serverCommand = "Set-Location '$repoRoot'; npm start"
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit','-NoProfile','-Command',$serverCommand) -WindowStyle Normal
Start-Sleep -Seconds 2
Set-Location $repoRoot
& $tunnelPath.Source tunnel --url http://localhost:3001
