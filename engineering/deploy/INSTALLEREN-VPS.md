# Clearwork Engineering 1.0 installeren op de OVH-VPS
### naast LaunchLab, VCE en Industrie Service

Het installatiescript is hetzelfde als dat van Industrie Service en houdt rekening met de andere apps:

- **Eigen namen:** container, netwerk en datavolume heten altijd `clearwork-engineering…`.
- **Vrije poort:** standaard 8210; is die bezet, dan kiest het script een vrije poort tussen 8210 en 8299 (Industrie Service gebruikt 8090-8199).
- **Alleen intern bereikbaar:** de app luistert op `127.0.0.1`; het domein loopt via de bestaande webserver.
- **Bestaande webserver ongemoeid:** het script herkent Caddy, nginx of een webserver in Docker en **voegt alleen een eigen site toe**. Caddyfile krijgt eerst een reservekopie; bij een ongeldige configuratie wordt de wijziging teruggedraaid.

## Stap 1 – Subdomein (DNS)

Voorstel: `engineering.launchlab-bv.nl`. Maak in de OVH Manager (Domeinen → DNS-zone) een **A-record** naar het IP-adres van de VPS (hetzelfde IP als de andere apps).

## Stap 2 – Code op de server

```bash
ssh ubuntu@JOUW_VPS_IP
sudo mkdir -p /opt/apps && cd /opt/apps
sudo git clone --depth 1 --branch <branch> https://github.com/LaunchLAB-BV/launchlab-site.git engineering-src
sudo cp -r engineering-src/engineering /opt/apps/engineering
cd /opt/apps/engineering
```

Of zonder git: maak lokaal een zip met `git archive HEAD:engineering -o clearwork-engineering-1.0.0.zip`, kopieer die met `scp` en pak hem uit in `/opt/apps/engineering`.

## Stap 3 – Installeren en koppelen

```bash
sudo DOMEIN=engineering.launchlab-bv.nl bash deploy/install.sh
```

Het script:

1. maakt `.env` aan en toont één keer het **beheerwachtwoord** (inlog: `beheer@engineering.local`); bewaar het;
2. kiest een vrije interne poort;
3. maakt een back-up als er al een versie draait (in `backups/`);
4. bouwt en start de container (herstart automatisch na een reboot);
5. koppelt het domein aan Caddy of nginx en regelt HTTPS.

Het script kun je veilig opnieuw draaien, ook voor een update.

## Stap 4 – AI aanzetten

Zet in `/opt/apps/engineering/.env`:

```
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL=claude-opus-5-5
```

en herstart: `sudo docker compose -p clearwork-engineering up -d`. Zonder sleutel werkt alles, met regelgebaseerde voorstellen in plaats van Claude. Met `AI_WEBSEARCH=1` mag de copilot het web doorzoeken (bijvoorbeeld de actuele lijst geharmoniseerde normen).

## Beheer

| Wat | Commando |
|---|---|
| Logs | `sudo docker compose -p clearwork-engineering logs --tail=100 -f` |
| Herstarten | `sudo docker compose -p clearwork-engineering restart` |
| Back-up data | `sudo docker run --rm -v clearwork-engineering_engineering-data:/data:ro -v $PWD/backups:/b alpine tar czf /b/handmatig-$(date +%F).tgz -C /data .` |
| Gezondheid | `curl http://127.0.0.1:8210/api/health` |

Alle data (SQLite) staat in het volume `clearwork-engineering_engineering-data`. Neem dat volume op in de reguliere server-back-up: een technisch dossier moet 10 jaar bewaard blijven.

## Webserver in Docker (scenario C)

Draait de webserver zelf in een container, dan koppelt het script de app aan dat Docker-netwerk. Voeg daar zelf een site toe voor het domein die doorstuurt naar `http://clearwork-engineering:8080`. Zet bij nginx `proxy_buffering off` en `proxy_read_timeout 15m` (copilot streamt; AI-analyses kunnen enkele minuten duren).

### Op de LaunchLab-VPS (edge-Caddy)

Op de OVH-VPS draait Caddy als container `edge-caddy-1` (map `/opt/edge`) en leest extra sites uit `/opt/edge/sites`. Het script koppelt de app al aan het netwerk `edge`; voeg daarna één site toe:

```bash
sudo tee /opt/edge/sites/engineering.caddy > /dev/null <<'EOT'
engineering.launchlab-bv.nl {
	encode gzip
	reverse_proxy clearwork-engineering:8080 {
		flush_interval -1
	}
}
EOT
sudo docker exec edge-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo docker exec edge-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Gebruik dezelfde bestandsextensie als de andere bestanden in `/opt/edge/sites` (zie de `import`-regel in `/opt/edge/Caddyfile`).
