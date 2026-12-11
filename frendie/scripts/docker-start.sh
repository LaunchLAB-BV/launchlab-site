#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != --demo ]; }; then
  printf '%s\n' 'Gebruik: bash scripts/docker-start.sh [--demo]' >&2
  exit 1
fi
bash scripts/docker-setup.sh "$@"
docker compose version >/dev/null
docker compose config --quiet
if [ "${1:-}" = --demo ] && ! grep -Eq '^DEMO_MODE=true[[:space:]]*$' .env; then
  printf '%s\n' 'Zet DEMO_MODE=true in de bestaande .env en start opnieuw met --demo.' >&2
  exit 1
fi
docker compose up -d --build --wait --wait-timeout 180
if [ "${1:-}" = --demo ]; then
  docker compose --profile tools run --rm seed
  printf '%s\n' 'Demo: chantal@demo.frendie.eu / frendie-demo-2026. De voorbeeldgegevens zijn opnieuw gevuld.'
fi
docker compose ps
printf '%s\n' 'Frendie is gestart. Standaard: http://localhost:3000 (of de APP_URL in .env).'
printf '%s\n' 'Lokale verificatie- en herstelmails: /dev/postvak. Stoppen: docker compose down.'
