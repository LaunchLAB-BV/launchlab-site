#!/usr/bin/env bash
# Creates configuration only. Does not start or publish Frendie.
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
target_file=.env
case "${1:-}" in
  --production) target_file=.env.production ;;
  --demo|"") ;;
  *) printf '%s\n' 'Gebruik: bash scripts/docker-setup.sh [--production | --demo]' >&2; exit 1 ;;
esac
if [ "$#" -gt 1 ]; then printf '%s\n' 'Te veel argumenten.' >&2; exit 1; fi
if [ -e "$target_file" ]; then
  printf '%s\n' "$target_file bestaat al en is behouden."
  exit 0
fi
command -v docker >/dev/null || { printf '%s\n' 'Installeer en start Docker Desktop of Docker Engine met Compose.' >&2; exit 1; }
docker info >/dev/null
umask 077
temporary_file="$(mktemp "${target_file}.tmp.XXXXXX")"
trap 'rm -f -- "$temporary_file"' EXIT
docker run --rm --mount "type=bind,source=$project_dir,target=/source,readonly" node:22-bookworm-slim \
  node /source/scripts/docker-env.mjs "$@" > "$temporary_file"
test -s "$temporary_file"
# Hard link is an atomic no-overwrite publish of the newly generated file.
ln -- "$temporary_file" "$target_file"
printf '%s\n' "$target_file is aangemaakt met drie unieke databasewachtwoorden."
if [ "$target_file" = .env.production ]; then
  printf '%s\n' 'Vul APP_URL, DOMAIN, ACME_EMAIL en SMTP in voordat je productie start.'
fi
