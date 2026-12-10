# Clearwork Industrie Service 6.0 installeren op de OVH-VPS
### naast VCE en de LaunchLab-app

Het installatiescript houdt rekening met andere apps op dezelfde server:

- **Eigen namen:** container, netwerk en datavolume heten altijd `industrie-service…`, dus ze botsen niet met VCE of LaunchLab.
- **Vrije poort:** gebruikt een andere app poort 8090 al? Dan kiest het script zelf een vrije poort (8091, 8092, …).
- **Alleen intern bereikbaar:** de app luistert alleen op de server zelf. Het domein loopt via je bestaande webserver.
- **Bestaande webserver ongemoeid:** het script herkent Caddy, nginx of een webserver in Docker. Het **voegt alleen een eigen site toe** en wijzigt of overschrijft niets van VCE of LaunchLab. Bij Caddy maakt het eerst een reservekopie van de Caddyfile. Klopt de nieuwe instelling niet, dan draait het de wijziging terug.
- **Bijwerken vanaf v5:** draait er al een `industrie-service`-container (bijvoorbeeld v5.0.1)? Dan maakt het script eerst een back-up. Het neemt de data en de instellingen mee, dus bestaande accounts en wachtwoorden blijven werken.

---

## Stap 1 – Subdomein aanmaken (DNS)

Kies een subdomein, bijvoorbeeld `industrie.jouwdomein.nl`. Maak in je DNS-beheer (OVH Manager → Domeinen → DNS-zone,
of waar je domein staat) een **A-record** aan dat naar het IP-adres van de VPS wijst. Gebruik hetzelfde IP-adres als VCE en LaunchLab.

## Stap 2 – Pakket op de server zetten

Vanaf je eigen computer:

```bash
scp clearwork-industrieservice-6.0.0.zip ubuntu@JOUW_VPS_IP:/tmp/
```

Op de VPS (OVH-gebruikers heten meestal `ubuntu` of `debian`):

```bash
ssh ubuntu@JOUW_VPS_IP
sudo mkdir -p /opt && cd /opt
sudo apt-get install -y unzip
sudo unzip -o /tmp/clearwork-industrieservice-6.0.0.zip
cd /opt/industrie-service
```

> Stond v5 al in `/opt/industrie-service`? Dan pakt `unzip -o` de nieuwe versie eroverheen uit. Je bestaande `.env` blijft staan.

## Stap 3 – Installeren en koppelen

```bash
sudo DOMEIN=industrie.jouwdomein.nl bash deploy/install.sh
```

Het script laat eerst zien welke apps er al draaien. Daarna doet het het volgende:

1. **Instellingen:** maakt `.env` aan. Bij een nieuwe installatie toont het één keer het **beheerwachtwoord**: bewaar dat.
2. **Poort:** kiest een vrije interne poort.
3. **Back-up:** maakt een back-up als er al een oude versie draait. Die komt in `backups/`.
4. **Starten:** bouwt de app en start hem. Hij herstart automatisch na een reboot.
5. **Domein:** koppelt het domein aan je bestaande webserver:

| Wat draait er op poort 80/443? | Wat het script doet |
|---|---|
| **A. Caddy** | Voegt een blok voor je domein toe aan `/etc/caddy/Caddyfile` en herlaadt Caddy. Het HTTPS-certificaat komt vanzelf. |
| **B. nginx** | Maakt `/etc/nginx/sites-available/industrie-service` aan, test met `nginx -t`, herlaadt nginx en vraagt via certbot het HTTPS-certificaat aan. |
| **C. Webserver in Docker** (bijv. nginx, Caddy of Traefik in een container) | Koppelt de app aan het Docker-netwerk van die webserver. Daar voeg je zelf één site toe die doorstuurt naar `http://industrie-service:8080` (zie hieronder). |
| **Niets** | Installeer eerst Caddy (`sudo apt-get install -y caddy`) en draai het script opnieuw. |

Het script kun je veilig opnieuw draaien. Het slaat over wat al geregeld is.

### Scenario C – voorbeeld voor een webserver in Docker

**Caddy in Docker** (in de Caddyfile van die container):
```
industrie.jouwdomein.nl {
	reverse_proxy industrie-service:8080 {
		flush_interval -1
	}
}
```

**nginx in Docker:** gebruik `deploy/nginx-industrie-service.conf` en vervang `proxy_pass http://127.0.0.1:8090;` door
`proxy_pass http://industrie-service:8080;`.

**Traefik:** voeg labels toe in `docker-compose.override.yml` (dit bestand maakt het script al aan) onder de service
`industrie-service`. Bijvoorbeeld: `traefik.enable=true`, `traefik.http.routers.industrie.rule=Host(\`industrie.jouwdomein.nl\`)`,
`traefik.http.services.industrie.loadbalancer.server.port=8080`. Daarna: `sudo docker compose up -d`.

## Stap 4 – Eerste keer inloggen

Ga naar `https://industrie.jouwdomein.nl` en log in:

- **Nieuwe installatie:** gebruik `beheer@industrie-service.local` met het wachtwoord uit stap 3.
- **Bijgewerkt vanaf v5:** je bestaande accounts werken gewoon.

Daarna:

- **Gebruikers toevoegen:** ga naar `/workspace` → *Gebruikersbeheer* → *Nieuw account*. Een klantaccount koppel je aan de klantcode van het bedrijf (bijv. `noordchem`).
- **Klantenbestand:** onder *Klanten* staan 8 voorbeeldbedrijven. Die zijn verzonnen; vervang ze door je eigen klanten met hun fabriekspaspoort.

---

## Inloggen lukt niet? Accounts en wachtwoorden

```bash
cd /opt/industrie-service
sudo docker compose exec industrie-service node server/beheer.js lijst
sudo docker compose exec industrie-service node server/beheer.js wachtwoord klant@demo.clearwork.local NieuwWachtwoord2026
```

- **Staat de klant niet in de lijst?** Dan staan de demo-accounts uit. Zet `DEMO_ACCOUNTS=1` in `.env` en draai `sudo bash deploy/install.sh` opnieuw.
  Demo-accounts: `klant@demo.clearwork.local` (NoordChem) en `klant.<klantcode>@demo.clearwork.local` (bijv. `klant.delta-coatings@…`).
  Wachtwoord: `DEMO_PASSWORD` uit `.env`, of `ClearworkDemo2026!` als dat leeg is. Bij elke start worden de demo-accounts hierop gezet.
- **"Te veel inlogpogingen":** wacht 15 minuten. De blokkade geldt per e-mailadres.
- **Echte klanten:** maak ze aan in `/workspace` → *Gebruikersbeheer*. Daar kun je ook per account het wachtwoord resetten.

## Dagelijks beheer

Alle commando's voer je uit in `/opt/industrie-service`:

| Taak | Commando |
|---|---|
| Status van alle apps | `sudo docker ps` |
| Logs van deze app | `sudo docker compose logs -f --tail=100` |
| Herstarten | `sudo docker compose restart` |
| Stoppen (data blijft) | `sudo docker compose down` |
| Back-up maken | `sudo docker run --rm -v industrie-service_industrie-data:/data:ro -v "$PWD/backups":/b alpine tar czf /b/backup-$(date +%F).tgz -C /data .` |
| Back-up terugzetten | `sudo docker compose stop && sudo docker run --rm -v industrie-service_industrie-data:/data -v "$PWD/backups":/b alpine sh -c 'tar xzf /b/backup-DATUM.tgz -C /data' && sudo docker compose start` |

Deze commando's raken alleen Industrie Service. VCE en LaunchLab blijven draaien.

## Bijwerken naar een nieuwe versie

```bash
cd /opt && sudo unzip -o /tmp/clearwork-industrieservice-NIEUW.zip
cd /opt/industrie-service && sudo DOMEIN=industrie.jouwdomein.nl bash deploy/install.sh
```

Het script maakt automatisch eerst een back-up. Je `.env` en je data blijven behouden.

## Problemen oplossen

- **Certificaat mislukt:** het A-record wijst nog niet naar de VPS. Controleer met `getent hosts industrie.jouwdomein.nl` en wacht tot de DNS is bijgewerkt.
- **502 Bad Gateway:** de app draait niet. Kijk met `sudo docker compose logs --tail=100`.
- **Bouwen faalt door te weinig geheugen:** dat gebeurt bij kleine VPS'en met 1 GB. Maak eenmalig een swapbestand aan:
  `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`
- **Firewall:** let op, Docker-poorten omzeilen `ufw`. Daarom luistert de app standaard alleen op `127.0.0.1`. Zet `BIND` in `.env` nooit op `0.0.0.0`.
