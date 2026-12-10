#!/usr/bin/env bash
# Clearwork Industrie Service 6.0 installeren of bijwerken op een Linux-VPS met Docker,
# naast andere apps (zoals VCE en LaunchLab) die al op dezelfde server draaien.
#
# Gebruik (vanuit de map industrie-service):
#   sudo bash deploy/install.sh                          # alleen de app installeren/bijwerken
#   sudo DOMEIN=industrie.jouwdomein.nl bash deploy/install.sh   # én koppelen aan een (sub)domein
#
# Wat het script NIET doet: bestaande sites, containers of webserver-instellingen van andere apps
# wijzigen of overschrijven. Het voegt alleen een eigen blok/bestand toe voor dit domein.
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT=industrie-service
CONTAINER=industrie-service
VOLUME="${PROJECT}_industrie-data"
DOMEIN="${DOMEIN:-}"

stap(){ printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
let_op(){ printf '\033[1;33m[let op]\033[0m %s\n' "$*"; }
fout(){ printf '\033[1;31m[fout]\033[0m %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- 1. Vereisten
stap "Vereisten controleren"
[ "$(id -u)" = 0 ] || fout "Voer dit script uit met sudo."
command -v docker >/dev/null 2>&1 || fout "Docker ontbreekt. Installeer: curl -fsSL https://get.docker.com | sh"
docker compose version >/dev/null 2>&1 || fout "Docker Compose ontbreekt. Installeer het pakket docker-compose-plugin."
command -v ss >/dev/null 2>&1 || fout "Het commando 'ss' ontbreekt (pakket iproute2)."
echo "Docker: $(docker --version)"

# ---------------------------------------------------------------- 2. Wat draait er al?
stap "Bestaande apps op deze server"
docker ps --format '  {{.Names}}\t{{.Image}}\t{{.Ports}}' || true

poort_bezet(){ ss -ltnH "( sport = :$1 )" 2>/dev/null | grep -q .; }
eigen_poort(){ docker port "$CONTAINER" 8080/tcp 2>/dev/null | head -1 | sed 's/.*://'; }

# ---------------------------------------------------------------- 3. Instellingen (.env)
stap "Instellingen"
zet_env(){ sed -i "/^$1=/d" .env; printf '%s=%s\n' "$1" "$2" >> .env; }
if [ ! -f .env ]; then
  cp .env.production.example .env
  chmod 600 .env
  if docker inspect "$CONTAINER" >/dev/null 2>&1; then
    # Bestaande installatie (bijv. v5 uit een andere map): de instellingen daarvan overnemen.
    for SLEUTEL in WORKSPACE_ADMIN_EMAIL WORKSPACE_ADMIN_PASSWORD DEMO_ACCOUNTS DEMO_PASSWORD RESET_UIT \
                   WORKSPACE_ONLY APP_USER APP_PASSWORD ANTHROPIC_API_KEY AI_MODEL; do
      WAARDE="$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$CONTAINER" | grep -E "^${SLEUTEL}=" | head -1 | cut -d= -f2- || true)"
      [ -n "$WAARDE" ] && zet_env "$SLEUTEL" "$WAARDE"
    done
    echo "Nieuwe .env aangemaakt met de instellingen van de bestaande installatie."
    echo "Bestaande gebruikers en wachtwoorden blijven gewoon werken."
  else
    WACHTWOORD="$(openssl rand -base64 30 | tr -d '/+=' | cut -c1-20)"
    zet_env WORKSPACE_ADMIN_PASSWORD "$WACHTWOORD"
    NIEUW_WACHTWOORD="$WACHTWOORD"
    echo "Nieuwe .env aangemaakt."
  fi
else
  echo "Bestaande .env gevonden; instellingen blijven behouden."
fi

# Vrije poort kiezen: de gewenste poort, tenzij een ándere app die al gebruikt.
POORT="$(grep -E '^POORT=' .env | cut -d= -f2 || true)"; POORT="${POORT:-8090}"
HUIDIG="$(eigen_poort || true)"
if poort_bezet "$POORT" && [ "$HUIDIG" != "$POORT" ]; then
  OUD="$POORT"
  for p in $(seq 8090 8199); do
    if ! poort_bezet "$p" || [ "$HUIDIG" = "$p" ]; then POORT="$p"; break; fi
  done
  [ "$POORT" != "$OUD" ] || fout "Geen vrije poort gevonden tussen 8090 en 8199."
  let_op "Poort $OUD is al in gebruik door een andere app; Industrie Service gebruikt poort $POORT."
fi
zet_env POORT "$POORT"
echo "Interne poort: ${POORT} (alleen bereikbaar op de server zelf)"

# ---------------------------------------------------------------- 4. Bestaande installatie (v5) veiligstellen
if docker inspect "$CONTAINER" >/dev/null 2>&1; then
  OUD_VOLUME="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$CONTAINER")"
  OUD_IMAGE="$(docker inspect -f '{{.Config.Image}}' "$CONTAINER")"
  stap "Bestaande installatie gevonden ($OUD_IMAGE) - back-up maken"
  mkdir -p backups
  if [ -n "$OUD_VOLUME" ]; then
    BESTAND="backups/backup-$(date +%Y%m%d-%H%M%S).tgz"
    docker run --rm -v "$OUD_VOLUME":/data:ro -v "$PWD/backups":/b alpine \
      tar czf "/b/$(basename "$BESTAND")" -C /data .
    echo "Back-up: $PWD/$BESTAND"
    # Stond de oude versie in een map met een andere naam? Dan de data meenemen naar het vaste volume.
    if [ "$OUD_VOLUME" != "$VOLUME" ] && ! docker volume inspect "$VOLUME" >/dev/null 2>&1; then
      echo "Data overzetten van volume $OUD_VOLUME naar $VOLUME"
      docker volume create --label com.docker.compose.project="$PROJECT" --label com.docker.compose.volume=industrie-data "$VOLUME" >/dev/null
      docker run --rm -v "$OUD_VOLUME":/van:ro -v "$VOLUME":/naar alpine sh -c 'cp -a /van/. /naar/'
    fi
  fi
  # Oude container verwijderen (data blijft in het volume); compose maakt hem opnieuw aan.
  docker rm -f "$CONTAINER" >/dev/null
fi

# ---------------------------------------------------------------- 5. Webserver op poort 80/443
stap "Webserver op poort 80/443 herkennen"
PROXY=geen
LUISTERAAR="$(ss -ltnpH '( sport = :443 or sport = :80 )' 2>/dev/null || true)"
if echo "$LUISTERAAR" | grep -q '"caddy"'; then PROXY=caddy
elif echo "$LUISTERAAR" | grep -q '"nginx"'; then PROXY=nginx
elif echo "$LUISTERAAR" | grep -q 'docker-proxy'; then PROXY=docker
elif echo "$LUISTERAAR" | grep -q .; then PROXY=anders
fi
PROXY_CONTAINER="$(docker ps --filter publish=443 --format '{{.Names}}' | head -1)"
[ -n "$PROXY_CONTAINER" ] || PROXY_CONTAINER="$(docker ps --filter publish=80 --format '{{.Names}}' | head -1)"
case "$PROXY" in
  caddy)  echo "Gevonden: Caddy (op de server zelf).";;
  nginx)  echo "Gevonden: nginx (op de server zelf).";;
  docker) echo "Gevonden: een webserver in Docker-container '${PROXY_CONTAINER}'.";;
  anders) echo "Gevonden: een andere webserver:"; echo "$LUISTERAAR";;
  geen)   echo "Er luistert nog niets op poort 80/443.";;
esac

# Draait de webserver zelf in Docker? Dan de app aan het netwerk van die container koppelen,
# zodat de webserver hem bereikt via http://industrie-service:8080 (zonder open poort naar buiten).
BIND="$(grep -E '^BIND=' .env | cut -d= -f2 || true)"; BIND="${BIND:-127.0.0.1}"
PROXY_NET=""
if [ "$PROXY" = docker ] && [ -n "$PROXY_CONTAINER" ]; then
  PROXY_NET="$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$PROXY_CONTAINER" | tr ' ' '\n' | grep -v '^$' | grep -vx bridge | grep -vx host | head -1 || true)"
  if [ -n "$PROXY_NET" ]; then
    cat > docker-compose.override.yml <<EOT
# Aangemaakt door deploy/install.sh: koppelt de app aan het netwerk van webserver '${PROXY_CONTAINER}'.
services:
  industrie-service:
    networks: [default, webproxy]
networks:
  webproxy:
    external: true
    name: ${PROXY_NET}
EOT
    echo "App wordt gekoppeld aan Docker-netwerk '${PROXY_NET}' (bereikbaar als industrie-service:8080)."
  else
    BIND=172.17.0.1
    echo "Webserver-container zit op het standaard Docker-netwerk; app luistert op ${BIND}:${POORT}."
  fi
  zet_env BIND "$BIND"
fi

# ---------------------------------------------------------------- 6. Bouwen en starten
stap "Bouwen en starten (de eerste keer duurt dit enkele minuten)"
docker compose -p "$PROJECT" up -d --build

echo -n "Wachten tot de app gezond is"
GEZOND=0
for _ in $(seq 1 45); do
  if curl -fsS "http://${BIND}:${POORT}/api/health" >/dev/null 2>&1; then GEZOND=1; break; fi
  echo -n "."; sleep 2
done
echo
[ "$GEZOND" = 1 ] || fout "De app reageert niet. Bekijk de logs: docker compose -p $PROJECT logs --tail=100"
curl -fsS "http://${BIND}:${POORT}/api/health"; echo

koppel_caddy(){
  local CF=/etc/caddy/Caddyfile
  [ -f "$CF" ] || fout "$CF niet gevonden."
  if grep -qE "^[[:space:]]*${DOMEIN//./\\.}([[:space:],{]|$)" "$CF"; then
    let_op "$DOMEIN staat al in $CF; niets gewijzigd."; return
  fi
  cp "$CF" "$CF.bak-$(date +%Y%m%d-%H%M%S)"
  cat >> "$CF" <<EOT

# Clearwork Industrie Service (toegevoegd door deploy/install.sh)
${DOMEIN} {
	encode gzip
	reverse_proxy 127.0.0.1:${POORT} {
		flush_interval -1
	}
}
EOT
  if caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1; then
    systemctl reload caddy && echo "Caddy herladen; HTTPS-certificaat wordt automatisch aangevraagd."
  else
    let_op "Caddy-configuratie ongeldig; wijziging teruggedraaid."
    cp "$(ls -t "$CF".bak-* | head -1)" "$CF"; return 1
  fi
}

koppel_nginx(){
  local DOEL
  if [ -d /etc/nginx/sites-available ]; then DOEL=/etc/nginx/sites-available/industrie-service
  else DOEL=/etc/nginx/conf.d/industrie-service.conf; fi
  if [ -f "$DOEL" ]; then
    let_op "nginx-site voor Industrie Service bestaat al ($DOEL); niets gewijzigd."; return
  fi
  if grep -rqsE "server_name[^;]*[[:space:]]${DOMEIN//./\\.}[[:space:];]" /etc/nginx/ --exclude="$(basename "$DOEL")"; then
    let_op "$DOMEIN wordt al gebruikt in een andere nginx-site; niets gewijzigd."; return
  fi
  sed -e "s/app\.jouwdomein\.nl/${DOMEIN}/g" -e "s/127\.0\.0\.1:8090/127.0.0.1:${POORT}/g" \
    deploy/nginx-industrie-service.conf > "$DOEL"
  if [ -d /etc/nginx/sites-enabled ]; then ln -sf "$DOEL" /etc/nginx/sites-enabled/industrie-service; fi
  if nginx -t 2>/dev/null; then
    systemctl reload nginx && echo "nginx herladen."
  else
    let_op "nginx-configuratie ongeldig; nieuwe site weer verwijderd."
    rm -f "$DOEL" /etc/nginx/sites-enabled/industrie-service; nginx -t || true; return 1
  fi
  if command -v certbot >/dev/null 2>&1; then
    echo "HTTPS-certificaat aanvragen met certbot..."
    certbot --nginx -d "$DOMEIN" --redirect || let_op "certbot mislukt; probeer later: certbot --nginx -d $DOMEIN"
  else
    let_op "certbot ontbreekt. Installeer: apt-get install -y certbot python3-certbot-nginx && certbot --nginx -d $DOMEIN"
  fi
}

# ---------------------------------------------------------------- 7. Domein koppelen
if [ -n "$DOMEIN" ]; then
  stap "Koppelen aan https://${DOMEIN}"
  IP="$(curl -fsS -4 https://api.ipify.org 2>/dev/null || true)"
  DNS="$(getent ahostsv4 "$DOMEIN" 2>/dev/null | awk 'NR==1{print $1}' || true)"
  if [ -n "$IP" ] && [ "$DNS" != "$IP" ]; then
    let_op "DNS van $DOMEIN wijst naar '${DNS:-niets}', deze server is $IP. Maak eerst een A-record aan, anders lukt het certificaat niet."
  fi
  case "$PROXY" in
    caddy) koppel_caddy;;
    nginx) koppel_nginx;;
    docker)
      let_op "De webserver draait in Docker ('${PROXY_CONTAINER}'); die stel ik niet automatisch in."
      if [ -n "$PROXY_NET" ]; then echo "Voeg daar een site toe voor ${DOMEIN} -> http://industrie-service:8080"
      else echo "Voeg daar een site toe voor ${DOMEIN} -> http://172.17.0.1:${POORT}"; fi
      echo "Zie deploy/INSTALLEREN-VPS.md, scenario C.";;
    geen)
      let_op "Geen webserver gevonden. Installeer Caddy (apt-get install -y caddy) en draai dit script opnieuw met DOMEIN=...";;
    *) let_op "Onbekende webserver; voeg zelf een site toe naar 127.0.0.1:${POORT} (voorbeelden in deploy/).";;
  esac
fi

# ---------------------------------------------------------------- 8. Samenvatting
stap "Klaar"
echo "App intern:   http://${BIND}:${POORT}"
[ -n "$DOMEIN" ] && echo "App publiek:  https://${DOMEIN}"
echo "Beheeraccount: $(grep '^WORKSPACE_ADMIN_EMAIL=' .env | cut -d= -f2)"
if [ -n "${NIEUW_WACHTWOORD:-}" ]; then
  echo "Wachtwoord:    ${NIEUW_WACHTWOORD}   <- bewaar dit nu (staat ook in .env)"
fi
[ -z "$DOMEIN" ] && echo "Nog geen domein gekoppeld. Draai opnieuw met: sudo DOMEIN=industrie.jouwdomein.nl bash deploy/install.sh"
DEMO="$(grep -E '^DEMO_ACCOUNTS=' .env | cut -d= -f2 || true)"
if [ "$DEMO" = 1 ]; then
  DEMO_PW="$(grep -E '^DEMO_PASSWORD=' .env | cut -d= -f2- || true)"
  echo "Demo-accounts: AAN. Klant NoordChem: klant@demo.clearwork.local, overige: klant.<klantcode>@demo.clearwork.local"
  echo "Demo-wachtwoord: ${DEMO_PW:-ClearworkDemo2026!}"
else
  echo "Demo-accounts: UIT. Aanzetten: zet DEMO_ACCOUNTS=1 in .env en draai dit script opnieuw."
fi
echo "Alle accounts tonen:   sudo docker compose -p $PROJECT exec $CONTAINER node server/beheer.js lijst"
echo "Wachtwoord instellen:  sudo docker compose -p $PROJECT exec $CONTAINER node server/beheer.js wachtwoord <e-mail> <nieuw>"
echo "De andere apps op deze server zijn niet aangepast."
