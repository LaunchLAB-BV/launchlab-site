#!/usr/bin/env bash
# Clearwork Industrie Service 6.0 installeren of bijwerken op een Linux-VPS met Docker.
# Gebruik: sudo bash deploy/install.sh   (uitvoeren vanuit de map industrie-service)
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker ontbreekt. Installeer eerst Docker: curl -fsSL https://get.docker.com | sh" >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose (plugin) ontbreekt. Installeer het pakket docker-compose-plugin." >&2
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.production.example .env
  WACHTWOORD="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-20)"
  sed -i "s|^WORKSPACE_ADMIN_PASSWORD=.*|WORKSPACE_ADMIN_PASSWORD=${WACHTWOORD}|" .env
  chmod 600 .env
  echo "Nieuwe .env aangemaakt."
  echo "  Beheeraccount: $(grep '^WORKSPACE_ADMIN_EMAIL=' .env | cut -d= -f2)"
  echo "  Wachtwoord:    ${WACHTWOORD}"
  echo "  Bewaar dit wachtwoord nu; het staat ook in .env."
else
  echo "Bestaande .env gevonden; instellingen blijven behouden."
fi

docker compose up -d --build

POORT="$(grep -E '^POORT=' .env | cut -d= -f2)"; POORT="${POORT:-8090}"
echo -n "Wachten tot de app gezond is"
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${POORT}/api/health" >/dev/null 2>&1; then
    echo " - OK"
    curl -fsS "http://127.0.0.1:${POORT}/api/health"; echo
    echo "De app draait lokaal op http://127.0.0.1:${POORT}. Koppel je domein via Caddy of nginx (zie deploy/)."
    exit 0
  fi
  echo -n "."; sleep 2
done
echo
echo "De app reageert nog niet. Bekijk de logs met: docker compose logs --tail=100" >&2
exit 1
