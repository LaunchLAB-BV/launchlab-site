param([switch]$NoCache)

$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Host 'Lokale demo-instellingen in .env aangemaakt.'
}
# Lokale ontwikkelstart: legacy-app en beveiligde werkruimte beide beschikbaar.
$env:POORT = '8090'
$env:WORKSPACE_ONLY = '0'
$env:DEMO_ACCOUNTS = '1'
Write-Host 'Bouwen en starten van Clearwork V5 (poort 8090)...'
if ($NoCache) {
    Write-Host 'Schone rebuild van de Docker-image, zonder buildcache...'
    docker compose build --no-cache
    if ($LASTEXITCODE -ne 0) { throw 'De schone Docker-build is mislukt.' }
}
docker compose up -d --build --force-recreate --wait
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose mislukt. Lees docker compose logs.' }
Write-Host 'Alle modules: http://localhost:8090/#/cockpit'
Write-Host 'Nieuwe werkruimte: http://localhost:8090/workspace'
Write-Host 'Dit is een localhost-demo, geen productiebeveiliging.'
