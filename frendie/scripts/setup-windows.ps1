# Frendie - lokale setup voor Windows (PowerShell 5.1+).
# Gebruik (in de projectmap):   npm run setup:windows
#   of:                         powershell -ExecutionPolicy Bypass -File scripts\setup-windows.ps1
#
# Wat het doet:
#   1. zoekt PostgreSQL (psql.exe) en controleert of de server draait
#   2. maakt de rollen frendie_owner/frendie_app en de databases frendie/frendie_test (db\setup-local.sql)
#   3. maakt .env.local aan (indien nodig) met DEMO_MODE=true en PILOT_REGION=groningen
#   4. draait de migraties en vult de demodata
# Vereist: Node 22+, PostgreSQL 16 (bv. winget install PostgreSQL.PostgreSQL.16).

$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

function Find-PgBin {
  $cmd = Get-Command psql.exe -ErrorAction SilentlyContinue
  if ($cmd) { return (Split-Path -Parent $cmd.Source) }
  $candidates = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
    Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending
  if ($candidates) { return $candidates[0].DirectoryName }
  return $null
}

Write-Host "== Frendie setup ==" -ForegroundColor Cyan

$bin = Find-PgBin
if (-not $bin) {
  Write-Host "PostgreSQL niet gevonden." -ForegroundColor Red
  Write-Host "Installeer PostgreSQL 16, bijvoorbeeld met:  winget install PostgreSQL.PostgreSQL.16"
  Write-Host "Onthoud het wachtwoord dat je voor de gebruiker 'postgres' kiest en draai dit script daarna opnieuw."
  exit 1
}
$psql = Join-Path $bin "psql.exe"
$pgReady = Join-Path $bin "pg_isready.exe"
Write-Host "PostgreSQL gevonden in $bin"

& $pgReady -h localhost -p 5432 | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "De PostgreSQL-server draait niet op localhost:5432." -ForegroundColor Red
  Write-Host "Start de service via 'services.msc' (postgresql-x64-16) of in een beheerders-PowerShell:"
  Write-Host "  Start-Service postgresql-x64-16"
  exit 1
}

$secure = Read-Host "Wachtwoord van PostgreSQL-gebruiker 'postgres'" -AsSecureString
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
try {
  Write-Host "Rollen en databases aanmaken..."
  & $psql -h localhost -U postgres -v ON_ERROR_STOP=1 -q -f "db\setup-local.sql"
  if ($LASTEXITCODE -ne 0) { throw "db\setup-local.sql is mislukt (verkeerd wachtwoord?)" }
} finally {
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

if (-not (Test-Path ".env.local")) {
  Copy-Item ".env.example" ".env.local"
  Write-Host ".env.local aangemaakt vanuit .env.example"
}
$envText = Get-Content ".env.local" -Raw
$envText = $envText -replace "(?m)^DEMO_MODE=.*$", "DEMO_MODE=true"
$envText = $envText -replace "(?m)^PILOT_REGION=.*$", "PILOT_REGION=groningen"
Set-Content ".env.local" $envText -NoNewline
Write-Host ".env.local: DEMO_MODE=true, PILOT_REGION=groningen"

Write-Host "Migraties draaien..."
npm run db:migrate
if ($LASTEXITCODE -ne 0) { throw "Migraties mislukt" }
Write-Host "Demodata vullen..."
npm run db:seed
if ($LASTEXITCODE -ne 0) { throw "Seed mislukt" }

Write-Host ""
Write-Host "Klaar! Start de app met:  npm run dev" -ForegroundColor Green
Write-Host "Open daarna http://localhost:3000 en log in met chantal@demo.frendie.eu / frendie-demo-2026"
Write-Host "Mails (bevestigen, wachtwoord herstellen) staan op http://localhost:3000/dev/postvak"
