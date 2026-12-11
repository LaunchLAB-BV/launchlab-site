#!/usr/bin/env bash
# Frendie installeren of bijwerken op de LaunchLab-VPS, naast de andere apps.
#
#   cd /opt/apps/launchlab-site/frendie
#   sudo DOMEIN=frendie.launchlab-bv.nl bash deploy/install.sh
#
# Openbare demo zonder SMTP (accounts direct bevestigd, voorbeelddata, knop "Bekijk de demo"):
#   sudo DEMO=1 DOMEIN=frendie.launchlab-bv.nl bash deploy/install.sh
# Terug naar echt gebruik met e-mail: vul SMTP in .env.production in en draai met DEMO=0.
#
# Wat het script doet:
#   1. maakt (eenmalig) .env.production met drie unieke databasewachtwoorden;
#   2. kiest een vrije interne poort (8300-8399, alleen 127.0.0.1);
#   3. stopt met uitleg zolang SMTP nog niet is ingevuld (nodig voor registratie);
#   4. bouwt en start db, migraties, web en jobs (Compose-project "frendie");
#   5. voegt één site toe aan de edge-Caddy (/opt/edge/sites) en herlaadt die.
# Bestaande sites, containers en volumes van andere apps worden niet aangeraakt.
set -euo pipefail
cd "$(dirname "$0")/.."

DOMEIN="${DOMEIN:-frendie.launchlab-bv.nl}"
EDGE_DIR="${EDGE_DIR:-/opt/edge}"
EDGE_CONTAINER="${EDGE_CONTAINER:-edge-caddy-1}"
EDGE_NETWORK="${EDGE_NETWORK:-edge}"
ENVF=.env.production

stap(){ printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
let_op(){ printf '\033[1;33m[let op]\033[0m %s\n' "$*"; }
fout(){ printf '\033[1;31m[fout]\033[0m %s\n' "$*" >&2; exit 1; }
waarde(){ { grep -E "^$1=" "$ENVF" || true; } | tail -1 | cut -d= -f2- | sed -e "s/^['\"]//" -e "s/['\"]$//"; }
zet(){ local tmp; tmp="$(mktemp)"; grep -vE "^$1=" "$ENVF" > "$tmp" || true; printf '%s=%s\n' "$1" "$2" >> "$tmp"; cat "$tmp" > "$ENVF"; rm -f "$tmp"; }

stap "Vereisten controleren"
[ "$(id -u)" = 0 ] || fout "Voer dit script uit met sudo."
command -v docker >/dev/null || fout "Docker ontbreekt."
docker compose version >/dev/null 2>&1 || fout "Docker Compose ontbreekt (pakket docker-compose-plugin)."
command -v ss >/dev/null || fout "Het commando 'ss' ontbreekt (pakket iproute2)."

stap "Configuratie"
if [ ! -f "$ENVF" ]; then
  bash scripts/docker-setup.sh --production
fi
chmod 600 "$ENVF"
zet APP_URL "https://${DOMEIN}"
zet DOMAIN "$DOMEIN"
DEMO="${DEMO:-}"
if [ "$DEMO" = 1 ]; then
  zet DEMO_PUBLIC true; zet DEMO_MODE true; zet MAIL_TRANSPORT none
  let_op "Openbare demo: geen e-mail, nieuwe accounts zijn direct bevestigd, wachtwoordherstel werkt niet."
elif [ "$DEMO" = 0 ]; then
  zet DEMO_PUBLIC false; zet DEMO_MODE false; zet MAIL_TRANSPORT smtp
fi

poort_bezet(){ ss -ltnH "( sport = :$1 )" 2>/dev/null | grep -q .; }
HUIDIG="$(docker port frendie-web-1 3000/tcp 2>/dev/null | head -1 | sed 's/.*://' || true)"
POORT="$(waarde WEB_PORT)"; [ "$POORT" = 3000 ] && POORT=""
POORT="${POORT:-8300}"
if poort_bezet "$POORT" && [ "$HUIDIG" != "$POORT" ]; then
  for p in $(seq 8300 8399); do
    if ! poort_bezet "$p" || [ "$HUIDIG" = "$p" ]; then POORT="$p"; break; fi
  done
  poort_bezet "$POORT" && [ "$HUIDIG" != "$POORT" ] && fout "Geen vrije poort tussen 8300 en 8399."
fi
zet WEB_PORT "$POORT"
echo "Domein: https://${DOMEIN}  ·  interne poort: 127.0.0.1:${POORT}"

if [ "$(waarde MAIL_TRANSPORT)" != none ] && [ -z "$(waarde SMTP_HOST)" ]; then
  let_op "SMTP is nog niet ingevuld. Zonder e-mail kan niemand zijn account verifiëren of zijn wachtwoord herstellen."
  echo "Vul in $(pwd)/$ENVF in: MAIL_FROM, SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS"
  echo "en start dit script daarna opnieuw (de databasewachtwoorden blijven behouden)."
  echo "Alleen een demo zonder e-mail? Gebruik: sudo DEMO=1 DOMEIN=${DOMEIN} bash deploy/install.sh"
  exit 2
fi

COMPOSE=(docker compose --env-file "$ENVF" -f compose.production.yml)
if docker network inspect "$EDGE_NETWORK" >/dev/null 2>&1; then
  COMPOSE+=(-f deploy/compose.edge.yml)
  echo "Webcontainer wordt gekoppeld aan Docker-netwerk '$EDGE_NETWORK' (alias frendie-web)."
  UPSTREAM="frendie-web:3000"
else
  let_op "Docker-netwerk '$EDGE_NETWORK' niet gevonden; de app luistert alleen op 127.0.0.1:${POORT}."
  UPSTREAM=""
fi
export EDGE_NETWORK

mkdir -p backups && chown 1000:1000 backups

stap "Bouwen en starten (eerste keer enkele minuten)"
"${COMPOSE[@]}" config --quiet
"${COMPOSE[@]}" up -d --build --wait --wait-timeout 300 \
  || { "${COMPOSE[@]}" ps -a; "${COMPOSE[@]}" logs --tail=60 bootstrap migrate web jobs; fout "Starten mislukt."; }
curl -fsS "http://127.0.0.1:${POORT}/api/health" >/dev/null && echo "Gezondheidscontrole: OK"
if [ "$DEMO" = 1 ]; then
  stap "Voorbeelddata vullen (vervangt alleen bestaande demodata)"
  "${COMPOSE[@]}" run --rm --no-deps seed
fi

stap "Webserver (edge-Caddy)"
if [ -n "$UPSTREAM" ] && [ -d "$EDGE_DIR/sites" ] && docker inspect "$EDGE_CONTAINER" >/dev/null 2>&1; then
  EXT="$(ls "$EDGE_DIR/sites" 2>/dev/null | sed -n 's/.*\.\([A-Za-z]*\)$/\1/p' | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')"
  SITE="$EDGE_DIR/sites/frendie.${EXT:-caddy}"
  NIEUW=0; [ -f "$SITE" ] || NIEUW=1
  [ "$NIEUW" = 0 ] && cp "$SITE" "/tmp/frendie-site.bak"
  cat > "$SITE" <<EOT
# Frendie (beheerd door frendie/deploy/install.sh)
${DOMEIN} {
	encode gzip
	request_body {
		max_size 2MB
	}
	header -Server
	# Geen access log: URL's kunnen verificatie- of hersteltokens bevatten.
	reverse_proxy ${UPSTREAM} {
		flush_interval -1
	}
}
EOT
  if docker exec "$EDGE_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
    docker exec "$EDGE_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
    echo "Site toegevoegd: $SITE (Caddy herladen)."
  else
    if [ "$NIEUW" = 1 ]; then rm -f "$SITE"; else cp /tmp/frendie-site.bak "$SITE"; fi
    docker exec "$EDGE_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true
    fout "Caddy-configuratie ongeldig; site-bestand teruggezet. Andere sites zijn niet gewijzigd."
  fi
else
  let_op "Geen edge-Caddy gevonden. Laat je webserver ${DOMEIN} doorsturen naar http://127.0.0.1:${POORT} (zie docs/DOCKER.md §5.2)."
fi

stap "Klaar"
echo "Open https://${DOMEIN} zodra het DNS-record naar deze server wijst."
echo "Eerste beheerder (na registratie en verificatie):"
echo "  sudo ${COMPOSE[*]} run --rm --no-deps admin jouw@email.nl admin"
echo "Back-up: sudo ${COMPOSE[*]} run --rm --no-deps backup"
