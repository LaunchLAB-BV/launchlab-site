param([switch]$NoCache)

$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Host 'Lokale demo-instellingen aangemaakt in .env.'
}
# Deze expliciete demo-launcher herstelt alle V4-modules. Dit geldt alleen voor
# localhost en is NIET bestemd voor publiek gebruik of productiegegevens.
$env:POORT = '8090'
$env:WORKSPACE_ONLY = '0'
$env:DEMO_ACCOUNTS = '1'
$env:RESET_UIT = '0'
Write-Host 'Start Clearwork V5 met volledige V4-functies op localhost:8090 ...'
if ($NoCache) {
    Write-Host 'Schone rebuild van de Docker-image, zonder buildcache...'
    docker compose build --no-cache
    if ($LASTEXITCODE -ne 0) { throw 'De schone Docker-build is mislukt.' }
}
docker compose up -d --build --force-recreate --wait
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose is mislukt. Controleer Docker Desktop en docker compose logs.' }
Write-Host 'V5 werkruimte: http://localhost:8090/workspace'
Write-Host 'Volledige V4-app: http://localhost:8090/#/cockpit'
Write-Host 'Planbord: http://localhost:8090/#/planning'
Write-Host 'Werkbonnen: http://localhost:8090/#/ploeg'
Write-Host 'Demo-gebruikers: [rol]@demo.clearwork.local (binnendienst, werkvoorbereiding, buitendienst, klant, management)'
Write-Host 'Demo-wachtwoord: ClearworkDemo2026!  (NOOIT publiek gebruiken)'
