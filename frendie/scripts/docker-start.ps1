param([switch]$Demo)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
& (Join-Path $PSScriptRoot 'docker-setup.ps1') -Demo:$Demo
docker compose version *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose v2 ontbreekt.' }
docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'De Compose-configuratie is niet geldig.' }
if ($Demo -and -not (Select-String -Path .env -Pattern '^DEMO_MODE=true$' -Quiet)) {
  throw 'Zet DEMO_MODE=true in de bestaande .env en start opnieuw met -Demo.'
}
docker compose up -d --build --wait --wait-timeout 180
if ($LASTEXITCODE -ne 0) { throw 'Starten mislukt. Controleer docker compose logs --tail=80.' }
if ($Demo) {
  docker compose --profile tools run --rm seed
  if ($LASTEXITCODE -ne 0) { throw 'Demogegevens vullen mislukt.' }
  Write-Host 'Demo: chantal@demo.frendie.eu / frendie-demo-2026. De voorbeeldgegevens zijn opnieuw gevuld.'
}
docker compose ps
Write-Host 'Frendie is gestart. Standaard: http://localhost:3000 (of de APP_URL in .env).'
Write-Host 'Lokale verificatie- en herstelmails: /dev/postvak. Stoppen: docker compose down.'
