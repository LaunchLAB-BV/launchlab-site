param([switch]$Production, [switch]$Demo)
$ErrorActionPreference = 'Stop'
if ($Production -and $Demo) { throw 'Gebruik -Production of -Demo, niet beide.' }
$projectDirectory = Split-Path -Parent $PSScriptRoot
$targetFile = Join-Path $projectDirectory $(if ($Production) { '.env.production' } else { '.env' })
if (Test-Path -LiteralPath $targetFile) {
  Write-Host "$targetFile bestaat al en is behouden."
  return
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Installeer en start Docker Desktop met Linux-containers.' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker is niet bereikbaar. Start Docker Desktop.' }
$generatorArguments = @()
if ($Production) { $generatorArguments += '--production' }
if ($Demo) { $generatorArguments += '--demo' }
$content = & docker run --rm --mount "type=bind,source=$projectDirectory,target=/source,readonly" node:22-bookworm-slim node /source/scripts/docker-env.mjs @generatorArguments
if ($LASTEXITCODE -ne 0 -or -not $content) { throw 'Kon de configuratie niet genereren.' }
# CreateNew refuses to overwrite a file created concurrently. Never print secrets.
$stream = [System.IO.File]::Open($targetFile, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
try {
  $bytes = [System.Text.UTF8Encoding]::new($false).GetBytes(($content -join "`n") + "`n")
  $stream.Write($bytes, 0, $bytes.Length)
} finally { $stream.Dispose() }
Write-Host 'Configuratie aangemaakt met drie unieke databasewachtwoorden.'
if ($Production) { Write-Host 'Vul APP_URL, DOMAIN, ACME_EMAIL en SMTP in voordat je productie start.' }
