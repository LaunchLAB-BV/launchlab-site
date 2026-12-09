$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $root
docker compose down
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose stoppen is mislukt.' }
Write-Host 'Clearwork gestopt; databasevolume behouden.'
